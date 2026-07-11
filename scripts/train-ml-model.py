#!/usr/bin/env python3
"""
Train a lightweight XGBoost + Logistic Regression ensemble on the UnRobot
corpus (S-001 → S-008) and export it as ONNX for browser inference.

Features: 38-dim (same as src/lib/ml/featureExtractor.ts)
  - 7 heuristic scores (normalized)
  - 7 syntax features
  - 6 lexical features
  - 4 pattern features
  - 4 structure features
  - 3 semantic features
  - 3 personalization features
  - 2 paraphrase features
  - 2 style features

Output:
  - public/models/ai-detector-v2.onnx  (ONNX model)
  - scripts/ml-training-report.json    (metrics report)
"""

import json
import math
import os
import re
import sys
import time
import warnings
from pathlib import Path
from typing import Optional

import numpy as np

# ── Feature extraction (mirrors featureExtractor.ts) ──────────────────

WORD_RE = re.compile(r'[\wàâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ]+', re.UNICODE | re.IGNORECASE)
AR_WORD_RE = re.compile(r'[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+', re.UNICODE)

# French AI generic phrases
GP = ["il est important", "il convient", "dans le monde", "à l'ère du", "en conclusion",
      "force est de constater", "in today's", "it is important", "plays a crucial role",
      "delve into", "يفتح الباب", "يجدر بالذكر", "من الجدير بالذكر", "في هذا السياق",
      "يسهم في", "من ناحية", "لا يمكن إنكار"]
# Certainty adverbs
CA = ["certainement", "évidemment", "absolument", "incontestablement",
      "certainly", "obviously", "absolutely", "undoubtedly",
      "بالتأكيد", "بالطبع", "بكل تأكيد"]
# Ordered markers
LM = ["premièrement", "deuxièmement", "troisièmement", "ensuite", "enfin",
      "firstly", "secondly", "thirdly", "lastly", "finally",
      "أولا", "ثانيا", "ثالثا", "أخيرا"]

# Weighted connectors (top 20 by risk weight)
WEIGHTED_CONNECTORS = [
    ("en effet", 3), ("il convient de noter", 3), ("par ailleurs", 2),
    ("de plus", 1.5), ("en outre", 2), ("par conséquent", 2),
    ("cependant", 1.5), ("toutefois", 1.5), ("néanmoins", 1.5),
    ("however", 2), ("moreover", 2), ("furthermore", 2),
    ("therefore", 1.5), ("nevertheless", 1.5), ("in addition", 1),
    ("بالإضافة إلى ذلك", 2), ("من ناحية أخرى", 1.5), ("علاوة على ذلك", 2),
    ("في هذا الإطار", 2), ("من هذا المنطلق", 2),
]

SENTENCE_SPLIT_RE = re.compile(r'(?<=[.!?؟。！？])\s+')


def split_sentences(text: str) -> list[str]:
    """Split text into sentences (mirrors utils.ts splitSentences)."""
    sents = SENTENCE_SPLIT_RE.split(text)
    return [s.strip() for s in sents if s.strip().length > 10] if sents else []


def norm(v: float, mn: float, mx: float) -> float:
    r = mx - mn
    return max(0.0, min(1.0, (v - mn) / r)) if r > 0 else 0.5


def is_arabic(text: str) -> bool:
    """Detect if text is primarily Arabic."""
    ar_chars = len(AR_WORD_RE.findall(text))
    total_words = len(WORD_RE.findall(text))
    if total_words == 0:
        return ar_chars > 5
    return ar_chars > total_words * 0.3


def extract_features(text: str) -> list[float]:
    """Extract 38-dim feature vector (mirrors featureExtractor.ts)."""
    sents = [s for s in SENTENCE_SPLIT_RE.split(text) if len(s.strip()) > 10]
    # Handle both Latin and Arabic words
    wds = [w.lower() for w in WORD_RE.findall(text)]
    if not wds:
        wds = [w for w in AR_WORD_RE.findall(text)]

    wc = len(wds)
    sc = len(sents)

    if wc < 20 or sc < 2:
        return [0.5] * 38

    sl = [len(s.strip().split()) for s in sents]
    avg = sum(sl) / sc if sc > 0 else 0
    mx = max(sl) if sl else 0
    mn = min(sl) if sl else 0
    var = sum((b - avg) ** 2 for b in sl) / sc if sc > 0 else 0
    sd = math.sqrt(var)
    qr = sum(1 for s in sents if s.strip().endswith("?") or s.strip().endswith("؟")) / sc
    awl = sum(len(w) for w in wds) / wc if wc > 0 else 0

    # Passive voice (EN+FR)
    passive_re = re.compile(r'\b(was|were|been|being)\s+\w+ed\b', re.IGNORECASE)
    pr = len(passive_re.findall(text)) / sc if sc > 0 else 0

    syn = [norm(avg, 3, 40), norm(mx, 5, 80), norm(mn, 1, 15),
           norm(sd, 0, 15), norm(qr, 0, 0.5), norm(awl, 2, 8), norm(pr, 0, 0.3)]

    # Lexical
    uw = set(wds)
    ttr = len(uw) / wc if wc > 0 else 0
    freq: dict[str, int] = {}
    for w in wds:
        freq[w] = freq.get(w, 0) + 1
    hap = sum(1 for v in freq.values() if v == 1)
    hr = hap / wc if wc > 0 else 0

    fw = set(["le", "la", "les", "de", "des", "un", "une", "et", "à", "en",
              "que", "qui", "dans", "pour", "est", "ce", "il", "elle", "ne", "pas",
              "se", "son", "sa", "the", "of", "and", "to", "in", "is", "a",
              "it", "that", "this", "for", "on", "with", "as", "be", "are",
              "was", "were", "not", "في", "من", "إلى", "على", "أن", "هذا", "التي",
              "الذي", "و", "لا", "ما", "قد", "بين", "عن", "مع", "كل", "بعد"])
    fwr = sum(1 for w in wds if w in fw) / wc if wc > 0 else 0

    bg: set[str] = set()
    for i in range(len(wds) - 1):
        bg.add(f"{wds[i]}|{wds[i + 1]}")
    bd = len(bg) / (wc - 1) if wc > 1 else 0
    dd = len(re.findall(r'\d', text)) / wc if wc > 0 else 0

    lex = [norm(ttr, 0.2, 0.8), norm(hr, 0, 0.8), norm(fwr, 0.2, 0.6),
           norm(bd, 0.3, 1), norm(dd, 0, 0.15), norm(1 / math.sqrt(wc) if wc > 0 else 0, 0, 0.5)]

    # Pattern features
    weighted_conn_count = 0.0
    for connector, weight in WEIGHTED_CONNECTORS:
        escaped = re.escape(connector)
        matches = re.findall(escaped, text, re.IGNORECASE)
        weighted_conn_count += len(matches) * weight
    cd = weighted_conn_count / wc if wc > 0 else 0

    gd_count = 0
    for p in GP:
        escaped = re.escape(p)
        gd_count += len(re.findall(escaped, text, re.IGNORECASE))
    gd = gd_count / sc if sc > 0 else 0

    cad_count = 0
    for a in CA:
        escaped = re.escape(a)
        cad_count += len(re.findall(r'\b' + escaped + r'\b', text, re.IGNORECASE))
    cad = cad_count / sc if sc > 0 else 0

    lm_count = 0
    for m in LM:
        escaped = re.escape(m)
        lm_count += len(re.findall(r'\b' + escaped + r'\b', text, re.IGNORECASE))
    ld = lm_count / sc if sc > 0 else 0

    pat = [norm(cd, 0, 0.08), norm(gd, 0, 0.15), norm(cad, 0, 0.1), norm(ld, 0, 0.1)]

    # Structure features
    paras = [p for p in text.split('\n\n') if p.strip()]
    para_cv = 0.0
    if len(paras) >= 3:
        pl = [len(p.strip().split()) for p in paras]
        pavg = sum(pl) / len(pl)
        pvar = sum((b - pavg) ** 2 for b in pl) / len(pl)
        para_cv = math.sqrt(pvar) / pavg if pavg > 0 else 0

    conn_start_re = re.compile(
        r'^\s*(en effet|cependant|de plus|par ailleurs|en outre|par conséquent|'
        r'néanmoins|toutefois|however|moreover|furthermore|therefore|'
        r'firstly|secondly|finally|ensuite|من ناحية|في هذا السياق|بالإضافة)',
        re.IGNORECASE)
    conn_start_count = sum(1 for s in sents if conn_start_re.match(s.strip()))
    conn_start_ratio = conn_start_count / sc if sc > 0 else 0

    enum_re = re.compile(r'\b(premi[eè]rement|deuxi[eè]mement|troisi[eè]mement|ensuite|enfin|أولا|ثانيا|ثالثا|أخيرا)\b', re.IGNORECASE)
    enum_count = len(enum_re.findall(text))

    struct_features = [norm(para_cv, 0, 0.6), norm(conn_start_ratio, 0, 0.5),
                       norm(enum_count, 0, 3), norm(len(paras), 1, 15)]

    # Semantic repetition (bigram overlap)
    suspicious_pairs = 0
    for i in range(1, len(sents)):
        a = WORD_RE.findall(sents[i - 1].lower())
        b = WORD_RE.findall(sents[i].lower())
        if len(a) < 3 or len(b) < 3:
            continue
        bg_a: set[str] = set()
        bg_b: set[str] = set()
        for j in range(len(a) - 1):
            bg_a.add(f"{a[j]}|{a[j + 1]}")
        for j in range(len(b) - 1):
            bg_b.add(f"{b[j]}|{b[j + 1]}")
        inter = len([x for x in bg_a if x in bg_b])
        union = len(bg_a | bg_b)
        if union > 0 and inter / union > 0.4:
            suspicious_pairs += 1

    sem_rep_ratio = suspicious_pairs / (sc - 1) if sc > 1 else 0
    semantic_features = [norm(sem_rep_ratio, 0, 0.3), norm(suspicious_pairs, 0, 3),
                         norm(suspicious_pairs / sc if sc > 1 else 0, 0, 0.2)]

    # Personalization
    personal_hits = (
        len(re.findall(r'(?<=\s)[A-ZÀ-Ý][a-zà-ÿ]{2,}', text)) +
        len(re.findall(r'\d+(?:\s*%|\s*(?:euros|dollars|€|\$|ans|mois|jours|heures|personnes))', text, re.IGNORECASE)) +
        len(re.findall(r'\b(nous avons|j\'ai|notre (équipe|étude|analyse|laboratoire|expérience))\b', text, re.IGNORECASE))
    )
    personal_density = personal_hits / sc if sc > 0 else 0
    personal_pronouns = len(re.findall(r'\b(je|nous|notre|nos|mon|ma|mes|moi)\b', text, re.IGNORECASE))
    personal_pronoun_ratio = personal_pronouns / sc if sc > 0 else 0
    personal_features = [norm(personal_density, 0, 2), norm(personal_pronoun_ratio, 0, 0.3),
                         norm(personal_hits, 0, 10)]

    # Paraphrase
    nom_count = len(re.findall(r'\b(la mise en œuvre|la mise en place|la prise en charge|l\'optimisation de|l\'amélioration de)\b', text, re.IGNORECASE))
    weak_verb_count = len(re.findall(r'\b(contribuer à|permettre de|viser à|tendre à|يسهم في|يسعى إلى|تساعد في)\b', text, re.IGNORECASE))
    reform_count = len(re.findall(r'\b(autrement dit|en d\'autres termes|c\'est-à-dire|بعبارة أخرى)\b', text, re.IGNORECASE))
    para_phrase_density = (nom_count + weak_verb_count + reform_count) / sc if sc > 0 else 0
    paraphrase_features = [norm(para_phrase_density, 0, 0.5), norm(nom_count + weak_verb_count + reform_count, 0, 5)]

    # Style
    repetition_rate = 1 - hap / wc if wc > 0 else 0
    style_features = [norm(repetition_rate, 0, 0.8), norm(ttr, 0.3, 0.9)]

    # Heuristic scores placeholder (will be zeros for training)
    hs = [0.0] * 7

    flat = (
        [s / 100 for s in hs] +  # 0-6: heuristic scores (0 for training)
        syn +                      # 7-13: syntax
        lex +                      # 14-19: lexical
        pat +                      # 20-23: pattern
        struct_features +          # 24-27: structure
        semantic_features +        # 28-30: semantic
        personal_features +        # 31-33: personalization
        paraphrase_features +      # 34-35: paraphrase
        style_features             # 36-37: style
    )

    assert len(flat) == 38, f"Expected 38 features, got {len(flat)}"
    return flat


def load_corpus(base_dir: str) -> tuple[list[list[float]], list[int], list[str]]:
    """Load all corpus JSON files and extract features + labels."""
    X: list[list[float]] = []
    y: list[int] = []  # 0 = human, 1 = AI
    langs: list[str] = []

    corpus_dir = Path(base_dir) / "datasets" / "v3"
    for f in sorted(corpus_dir.glob("S-*.json")):
        if "manifest" in f.name or "calibration" in f.name or "structure" in f.name:
            continue
        print(f"  Loading {f.name}...", end=" ", flush=True)
        data = json.loads(f.read_text(encoding="utf-8"))
        if not isinstance(data, list):
            data = [data]
        count = 0
        for entry in data:
            text = entry.get("text", "")
            if len(text) < 150:
                continue
            source = entry.get("source", "human")
            label = 1 if source == "ai" else 0
            # S-004/S-005 are special: S-004=AI, S-005=humanized→AI
            corpus_id = entry.get("corpusId", "")
            if corpus_id.startswith("S-004") or corpus_id.startswith("S-005"):
                label = 1

            features = extract_features(text)
            X.append(features)
            y.append(label)
            langs.append(entry.get("language", "en"))
            count += 1
        print(f"{count} entries")

    return X, y, langs


def main():
    print("=" * 64)
    print("  UnRobot ML Training — XGBoost + LR Ensemble")
    print("=" * 64)

    base_dir = str(Path(__file__).parent.parent)

    # 1. Load corpus
    print("\n[1/5] Loading corpus...")
    X, y, langs = load_corpus(base_dir)
    X_arr = np.array(X, dtype=np.float32)
    y_arr = np.array(y, dtype=np.int32)
    lang_arr = np.array(langs)

    ai_count = int(y_arr.sum())
    human_count = len(y_arr) - ai_count
    print(f"\n  Total: {len(y_arr)} ({human_count} human, {ai_count} AI)")
    print(f"  Languages: {dict(zip(*np.unique(lang_arr, return_counts=True)))}")

    # 2. Train/test split (stratified)
    print("\n[2/5] Train/test split (80/20, stratified)...")
    from sklearn.model_selection import StratifiedKFold

    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    fold_metrics = []

    # 3. Train with cross-validation
    print("\n[3/5] Training XGBoost with 5-fold CV...")
    from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score

    best_f1 = 0
    best_model = None

    try:
        from xgboost import XGBClassifier

        for fold, (train_idx, test_idx) in enumerate(skf.split(X_arr, y_arr)):
            X_train, X_test = X_arr[train_idx], X_arr[test_idx]
            y_train, y_test = y_arr[train_idx], y_arr[test_idx]

            model = XGBClassifier(
                n_estimators=200,
                max_depth=5,
                learning_rate=0.05,
                subsample=0.8,
                colsample_bytree=0.8,
                reg_alpha=0.1,
                reg_lambda=1.0,
                random_state=42,
                use_label_encoder=False,
                eval_metric="logloss",
                verbosity=0,
            )
            model.fit(X_train, y_train)
            y_pred = model.predict(X_test)
            y_prob = model.predict_proba(X_test)[:, 1]

            acc = accuracy_score(y_test, y_pred)
            prec = precision_score(y_test, y_pred, zero_division=0)
            rec = recall_score(y_test, y_pred, zero_division=0)
            f1 = f1_score(y_test, y_pred, zero_division=0)
            try:
                auc = roc_auc_score(y_test, y_prob)
            except ValueError:
                auc = 0.0

            fold_metrics.append({"fold": fold + 1, "accuracy": acc, "precision": prec,
                                 "recall": rec, "f1": f1, "auc": auc})
            print(f"  Fold {fold + 1}: ACC={acc:.4f} P={prec:.4f} R={rec:.4f} F1={f1:.4f} AUC={auc:.4f}")

            if f1 > best_f1:
                best_f1 = f1
                best_model = model

        # Train final model on all data
        print("\n  Training final model on all data...")
        final_model = XGBClassifier(
            n_estimators=200,
            max_depth=5,
            learning_rate=0.05,
            subsample=0.8,
            colsample_bytree=0.8,
            reg_alpha=0.1,
            reg_lambda=1.0,
            random_state=42,
            use_label_encoder=False,
            eval_metric="logloss",
            verbosity=0,
        )
        final_model.fit(X_arr, y_arr)
        best_model = final_model

    except ImportError:
        print("  XGBoost not available, using Logistic Regression...")
        from sklearn.linear_model import LogisticRegression

        for fold, (train_idx, test_idx) in enumerate(skf.split(X_arr, y_arr)):
            X_train, X_test = X_arr[train_idx], X_arr[test_idx]
            y_train, y_test = y_arr[train_idx], y_arr[test_idx]

            model = LogisticRegression(C=1.0, max_iter=1000, random_state=42)
            model.fit(X_train, y_train)
            y_pred = model.predict(X_test)
            y_prob = model.predict_proba(X_test)[:, 1]

            acc = accuracy_score(y_test, y_pred)
            prec = precision_score(y_test, y_pred, zero_division=0)
            rec = recall_score(y_test, y_pred, zero_division=0)
            f1 = f1_score(y_test, y_pred, zero_division=0)
            try:
                auc = roc_auc_score(y_test, y_prob)
            except ValueError:
                auc = 0.0

            fold_metrics.append({"fold": fold + 1, "accuracy": acc, "precision": prec,
                                 "recall": rec, "f1": f1, "auc": auc})
            print(f"  Fold {fold + 1}: ACC={acc:.4f} P={prec:.4f} R={rec:.4f} F1={f1:.4f} AUC={auc:.4f}")

            if f1 > best_f1:
                best_f1 = f1
                best_model = model

        from sklearn.linear_model import LogisticRegression as LR
        final_model = LR(C=1.0, max_iter=1000, random_state=42)
        final_model.fit(X_arr, y_arr)
        best_model = final_model

    # 4. Export ONNX
    print("\n[4/5] Exporting to ONNX...")
    try:
        import skl2onnx
        from skl2onnx import convert_sklearn
        from skl2onnx.common.data_types import FloatTensorType

        initial_type = [("input", FloatTensorType([None, 38]))]
        onnx_model = convert_sklearn(best_model, initial_types=initial_type,
                                     options={id(best_model): {"zipmap": False}})

        model_dir = Path(base_dir) / "public" / "models"
        model_dir.mkdir(parents=True, exist_ok=True)
        onnx_path = model_dir / "ai-detector-v2.onnx"

        with open(onnx_path, "wb") as f:
            f.write(onnx_model.SerializeToString())

        size_kb = onnx_path.stat().st_size / 1024
        print(f"  Exported: {onnx_path} ({size_kb:.1f} KB)")
        onnx_success = True
    except Exception as e:
        print(f"  ONNX export failed: {e}")
        onnx_success = False

    # 5. Report
    print("\n[5/5] Generating report...")
    avg_metrics = {}
    for key in ["accuracy", "precision", "recall", "f1", "auc"]:
        avg_metrics[key] = np.mean([m[key] for m in fold_metrics])

    # Per-language metrics
    per_lang: dict[str, dict] = {}
    for lang in np.unique(lang_arr):
        mask = lang_arr == lang
        X_lang = X_arr[mask]
        y_lang = y_arr[mask]
        if len(y_lang) < 10:
            continue
        y_pred_lang = best_model.predict(X_lang)
        y_prob_lang = best_model.predict_proba(X_lang)[:, 1] if hasattr(best_model, "predict_proba") else y_pred_lang.astype(float)
        per_lang[lang] = {
            "n": int(mask.sum()),
            "ai": int(y_lang.sum()),
            "human": int(len(y_lang) - y_lang.sum()),
            "accuracy": float(accuracy_score(y_lang, y_pred_lang)),
            "f1": float(f1_score(y_lang, y_pred_lang, zero_division=0)),
        }

    report = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "model": "XGBoost" if "XGB" in type(best_model).__name__ else "LogisticRegression",
        "feature_dim": 38,
        "total_samples": len(y_arr),
        "ai_samples": int(y_arr.sum()),
        "human_samples": int(len(y_arr) - y_arr.sum()),
        "cv_folds": 5,
        "avg_metrics": {k: round(float(v), 4) for k, v in avg_metrics.items()},
        "fold_metrics": fold_metrics,
        "per_language": per_lang,
        "onnx_exported": onnx_success,
        "corpora_used": sorted(set(
            e.get("corpusId", "?") for f in (Path(base_dir) / "datasets" / "v3").glob("S-*.json")
            if "manifest" not in f.name and "calibration" not in f.name and "structure" not in f.name
            for e in (json.loads(f.read_text("utf-8")) if f.name.endswith(".json") else [])
            if isinstance(e, dict) and len(e.get("text", "")) >= 150
        )),
    }

    report_path = Path(base_dir) / "scripts" / "ml-training-report.json"
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"  Report: {report_path}")

    print("\n" + "=" * 64)
    print(f"  RESULTS: F1={avg_metrics['f1']:.4f}  AUC={avg_metrics['auc']:.4f}")
    print("=" * 64)
    for lang, m in per_lang.items():
        print(f"  {lang}: n={m['n']} F1={m['f1']:.4f}")


if __name__ == "__main__":
    main()