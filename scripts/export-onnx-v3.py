#!/usr/bin/env python3
"""
Export XGBoost v3 ONNX model for UnRobot.

v3 changelog vs v2:
  - Feature extraction FULLY aligned with featureExtractor.ts (Arabic-enriched)
  - is_arabic() now mirrors TS: counts Arabic chars / total non-space chars, threshold 0.3
  - Passive voice skipped for Arabic (different morphology)
  - Personal features use AR_PERSONAL_RE / AR_UNIT_RE for Arabic
  - Connector-start uses full AR_CONNECTOR_START list
  - Enumeration uses full AR_ENUMERATION list (with tatweel ً)
  - Paraphrase uses full AR_NOMINALIZATIONS / AR_WEAK_VERBS / AR_REFORMULATIONS
  - Certainty adverbs split by language (Arabic set vs FR+EN set)
  - Generic phrases uses full AR_GENERIC_PHRASES (24 items)
  - Function words uses full AR_FUNCTION_WORDS (43 items)
  - Weighted connectors include all Arabic entries from phrases.ts
  - splitSentences no longer filters by length > 10 (matches TS)
  - Combined WORD_RE matches TS (Latin + Arabic in one pass)

Input:  Trains XGBoost on full corpus (S-001 through S-008)
Output: public/models/ai-detector-v3.onnx
"""

import json
import math
import os
import re
import sys
import time
import warnings
from pathlib import Path

import numpy as np

warnings.filterwarnings("ignore")

# ── Feature extraction (MIRRORS featureExtractor.ts exactly) ─────────

# Combined word regex: Latin (with French accents) + Arabic
# Matches TS: /\b[\wàâä...]+\b|[\u0621-\u064A\u0671-\u06D3\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+/gi
WORD_RE = re.compile(
    r'\b[\wàâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ]+\b'
    r'|[\u0621-\u064A\u0671-\u06D3\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+',
    re.UNICODE | re.IGNORECASE
)

# Arabic script range (for is_arabic detection)
ARABIC_SCRIPT_RE = re.compile(r'[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]')

# ── Arabic constants (mirrors arabic-constants.ts) ──────────────────

AR_FUNCTION_WORDS = set([
    "في", "من", "على", "إلى", "عن", "مع", "أن", "التي", "الذي",
    "هذا", "هذه", "كان", "ليس", "هل", "لا", "ما", "بعد", "بين",
    "عند", "كل", "بعض", "أي", "قد", "أو", "و", "ثم", "لكن",
    "حتى", "إذا", "أنه", "الذين", "هو", "هي", "نحن", "أنا",
    "هم", "كنت", "ذلك", "هناك", "أكثر", "أول", "آخر", "عبر",
    "ضمن", "نحو", "خلال", "منذ", "حول", "دون", "contra", "فوق",
    "تحت", "أمام", "خلف", "لدى", "لدي", "ذات", "ذو", "ذي",
])

AR_GENERIC_PHRASES = [
    "من الجدير بالذكر",
    "يجدر بالذكر",
    "من المهم أن",
    "من الضروري أن",
    "في عالم اليوم",
    "يلعب دوراً محورياً",
    "يلعب دوراً هاماً",
    "في الختام",
    "وفي الختام",
    "لا يمكن إنكار أن",
    "لا يمكن تجاهل أن",
    "من هذا المنطلق",
    "في هذا السياق",
    "في هذا الإطار",
    "من ناحية أخرى",
    "بشكل عام",
    "في الوقت الحالي",
    "في الوقت الراهن",
    "من المهم الإشارة إلى",
    "يستلزم الأمر",
    "يتطلب الأمر",
    "في ظل",
    "في ضوء",
]

AR_CERTAINTY = ["بالتأكيد", "بالطبع", "بكل تأكيد", "حتماً", "أكيداً"]

AR_ENUMERATION = [
    "أولاً", "ثانياً", "ثالثاً", "رابعاً", "خامساً",
    "سادساً", "أخيراً", "وأخيراً",
]

AR_CONNECTOR_START = [
    "في الواقع", "ومع ذلك", "علاوة على ذلك", "بالإضافة إلى ذلك",
    "ومن ثم", "وبالتالي", "في هذا الصدد", "من ناحية",
    "من هذا المنطلق", "بناءً على ذلك", "استناداً إلى",
]

AR_PERSONAL_RE = re.compile(r'(أنا|نحن|لدينا|عندنا|لي|نا|معي|معنا)')
AR_UNIT_RE = re.compile(r'\d+\s*(٪|%|يورو|دولار|سنة|سنوات|شهر|أشهر|يوم|أيام|ساعة|ساعات|شخص|أشخاص|طالب|طلاب|مليون|مليار|كيلومتر|متر)')

AR_NOMINALIZATIONS = [
    "تحسين", "تطوير", "تعزيز", "رفع", "تقييم", "تحديث",
    "إدارة", "معالجة", "تنفيذ", "وضع", "تطبيق",
]
AR_WEAK_VERBS = [
    "يسهم في", "يساهم في", "يساعد في", "يساعد على",
    "يسعى إلى", "يهدف إلى", "يسعى وراء", "يسعى لتحقيق",
    "تساعد في", "يسمح بـ", "يتيح",
]
AR_REFORMULATIONS = [
    "بعبارة أخرى", "أي بعبارة أخرى", "بمعنى آخر",
    "أي أن", "بالتعبير الآخر",
]

# ── FR+EN constants ─────────────────────────────────────────────────

FR_EN_GENERIC_PHRASES = [
    "il est important", "il convient", "dans le monde", "à l'ère du",
    "en conclusion", "force est de constater", "in today's",
    "it is important", "plays a crucial role", "delve into",
]

FR_EN_CERTAINTY = [
    "certainement", "évidemment", "absolument", "incontestablement",
    "certainly", "obviously", "absolutely", "undoubtedly",
]

FR_EN_ENUMERATION = [
    "premièrement", "deuxièmement", "troisièmement", "ensuite", "enfin",
    "firstly", "secondly", "thirdly", "lastly", "finally",
]

FR_EN_FUNCTION_WORDS = set([
    "le", "la", "les", "de", "des", "un", "une", "et", "à", "en",
    "que", "qui", "dans", "pour", "est", "ce", "il", "elle", "ne", "pas",
    "se", "son", "sa", "the", "of", "and", "to", "in", "is", "a",
    "it", "that", "this", "for", "on", "with", "as", "be", "are",
    "was", "were", "not",
])

# ── Weighted connectors (mirrors phrases.ts WEIGHTED_CONNECTORS) ────

WEIGHTED_CONNECTORS = [
    # FR — Fort risque
    ("en effet", 1), ("il convient de noter que", 3), ("par ailleurs", 2),
    ("de plus", 2), ("en outre", 3), ("par conséquent", 2),
    ("cependant", 1), ("toutefois", 1), ("néanmoins", 1),
    ("de surcroît", 2), ("en conclusion", 3),
    ("cette approche permet de", 3),
    ("il est important de souligner", 2),
    # EN
    ("however", 1), ("moreover", 1), ("furthermore", 1),
    ("therefore", 1), ("consequently", 1), ("in conclusion", 3),
    # AR — Fort risque
    ("بالإضافة إلى ذلك", 3), ("علاوة على ذلك", 3),
    ("في هذا الإطار", 2), ("من هذا المنطلق", 2),
    ("ومن ثم", 2), ("وبالتالي", 2),
    # AR — Moyen risque
    ("من ناحية أخرى", 1.5), ("في هذا السياق", 1.5),
    ("ومع ذلك", 1), ("غير أنه", 1), ("في الواقع", 1),
]


def split_sentences(text: str) -> list[str]:
    """Mirror TS splitSentences: split on .!?؟ + ؛…, filter empty."""
    parts = re.split(r'[.!?؟]+|[؛…]', text)
    return [s.strip() for s in parts if s.strip()]


def is_arabic(text: str) -> bool:
    """Mirror TS isArabicText: Arabic chars / total non-space chars > 0.3."""
    ar_chars = len(ARABIC_SCRIPT_RE.findall(text))
    total_chars = len(re.sub(r'\s', '', text))
    return (ar_chars / total_chars) > 0.3 if total_chars > 0 else False


def norm(v: float, mn: float, mx: float) -> float:
    r = mx - mn
    return max(0.0, min(1.0, (v - mn) / r)) if r > 0 else 0.5


def extract_features(text: str) -> list[float]:
    """Extract 38-dim feature vector — EXACT mirror of featureExtractor.ts."""
    ar = is_arabic(text)
    sents = split_sentences(text)
    wds = [w.lower() for w in WORD_RE.findall(text)]
    wc = len(wds)
    sc = len(sents)

    sl = [len(s.split()) for s in sents]
    avg = sum(sl) / sc if sc > 0 else 0
    mx = max(sl) if sl else 0
    mn = min(sl) if sl else 0
    var = sum((b - avg) ** 2 for b in sl) / sc if sc > 0 else 0
    sd = math.sqrt(var)

    # Question ratio: support Arabic ؟
    qr = sum(1 for s in sents if s.endswith("?") or s.endswith("؟")) / sc if sc > 0 else 0

    awl = sum(len(w) for w in wds) / wc if wc > 0 else 0

    # Passive voice: skip for Arabic (different morphology)
    if not ar and sc > 0:
        passive_re = re.compile(r'\b(was|were|been|being)\s+\w+ed\b', re.IGNORECASE)
        pr = len(passive_re.findall(text)) / sc
    else:
        pr = 0.0

    syn = [norm(avg, 3, 40), norm(mx, 5, 80), norm(mn, 1, 15),
           norm(sd, 0, 15), norm(qr, 0, 0.5), norm(awl, 2, 8), norm(pr, 0, 0.3)]

    # ── Lexical features ──────────────────────────────────────────
    uw = set(wds)
    ttr = len(uw) / wc if wc > 0 else 0
    freq: dict[str, int] = {}
    for w in wds:
        freq[w] = freq.get(w, 0) + 1
    hap = sum(1 for v in freq.values() if v == 1)
    hr = hap / wc if wc > 0 else 0

    # Function words: FR+EN + AR (mirrors TS exactly)
    fw = FR_EN_FUNCTION_WORDS | AR_FUNCTION_WORDS
    fwr = sum(1 for w in wds if w in fw) / wc if wc > 0 else 0

    bg: set[str] = set()
    for i in range(len(wds) - 1):
        bg.add(f"{wds[i]}|{wds[i + 1]}")
    bd = len(bg) / (wc - 1) if wc > 1 else 0
    dd = len(re.findall(r'\d', text)) / wc if wc > 0 else 0

    lex = [norm(ttr, 0.2, 0.8), norm(hr, 0, 0.8), norm(fwr, 0.2, 0.6),
           norm(bd, 0.3, 1), norm(dd, 0, 0.15), norm(1 / math.sqrt(wc) if wc > 0 else 0, 0, 0.5)]

    # ── MODULE 4: Weighted connectors ────────────────────────────
    weighted_conn_count = 0.0
    for connector, weight in WEIGHTED_CONNECTORS:
        escaped = re.escape(connector)
        matches = re.findall(escaped, text, re.IGNORECASE)
        weighted_conn_count += len(matches) * weight
    cd = weighted_conn_count / wc if wc > 0 else 0

    # Generic AI phrases: FR+EN + AR
    gp = FR_EN_GENERIC_PHRASES + AR_GENERIC_PHRASES
    gd_count = 0
    for p in gp:
        escaped = re.escape(p)
        gd_count += len(re.findall(escaped, text, re.IGNORECASE))
    gd = gd_count / sc if sc > 0 else 0

    # Certainty adverbs: split by language
    ca = AR_CERTAINTY if ar else FR_EN_CERTAINTY
    cad_count = 0
    for a in ca:
        escaped = re.escape(a)
        cad_count += len(re.findall(escaped, text, re.IGNORECASE))
    cad = cad_count / sc if sc > 0 else 0

    # Enumeration markers: split by language
    lm = AR_ENUMERATION if ar else FR_EN_ENUMERATION
    lm_count = 0
    for m in lm:
        escaped = re.escape(m)
        lm_count += len(re.findall(escaped, text, re.IGNORECASE))
    ld = lm_count / sc if sc > 0 else 0

    pat = [norm(cd, 0, 0.08), norm(gd, 0, 0.15), norm(cad, 0, 0.1), norm(ld, 0, 0.1)]

    # ── MODULE 3: Structure features ─────────────────────────────
    paras = [p for p in text.split('\n\n') if p.strip()]
    para_cv = 0.0
    if len(paras) >= 3:
        pl = [len(p.strip().split()) for p in paras]
        pavg = sum(pl) / len(pl)
        pvar = sum((b - pavg) ** 2 for b in pl) / len(pl)
        para_cv = math.sqrt(pvar) / pavg if pavg > 0 else 0

    # Connector-start ratio: FR+EN + AR
    if ar:
        conn_start_parts = [re.escape(c) for c in AR_CONNECTOR_START]
        conn_start_re = re.compile(r'^(?:' + '|'.join(conn_start_parts) + r')\s', re.IGNORECASE)
    else:
        conn_start_re = re.compile(
            r'^\s*(en effet|cependant|de plus|par ailleurs|en outre|par conséquent|'
            r'néanmoins|toutefois|however|moreover|furthermore|therefore|'
            r'firstly|secondly|finally|ensuite)', re.IGNORECASE)
    conn_start_count = sum(1 for s in sents if conn_start_re.match(s.strip()))
    conn_start_ratio = conn_start_count / sc if sc > 0 else 0

    # Enumeration count
    if ar:
        enum_parts = [re.escape(e) for e in AR_ENUMERATION]
        enum_re = re.compile('|'.join(enum_parts), re.IGNORECASE)
    else:
        enum_re = re.compile(r'\b(premi[eè]rement|deuxi[eè]mement|troisi[eè]mement|ensuite|enfin)\b', re.IGNORECASE)
    enum_count = len(enum_re.findall(text))

    struct_features = [norm(para_cv, 0, 0.6), norm(conn_start_ratio, 0, 0.5),
                       norm(enum_count, 0, 3), norm(len(paras), 1, 15)]

    # ── MODULE 6: Semantic repetition (bigram overlap) ───────────
    suspicious_pairs = 0
    for i in range(1, len(sents)):
        a = [w.lower() for w in WORD_RE.findall(sents[i - 1])]
        b = [w.lower() for w in WORD_RE.findall(sents[i])]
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

    # ── MODULE 7: Personalization ────────────────────────────────
    if ar:
        # Arabic: no capitalization-based proper nouns
        personal_hits = len(AR_UNIT_RE.findall(text)) + len(AR_PERSONAL_RE.findall(text))
        personal_pronouns = len(AR_PERSONAL_RE.findall(text))
    else:
        personal_hits = (
            len(re.findall(r'(?<=\s)[A-ZÀ-Ý][a-zà-ÿ]{2,}', text)) +
            len(re.findall(r'\d+(?:\s*%|\s*(?:euros|dollars|€|\$|ans|mois|jours|heures|personnes))', text, re.IGNORECASE)) +
            len(re.findall(r'\b(nous avons|j\'ai|notre (équipe|étude|analyse|laboratoire|expérience))\b', text, re.IGNORECASE)) +
            len(re.findall(r'\b(par exemple|tel que|notamment)\b', text, re.IGNORECASE))
        )
        personal_pronouns = len(re.findall(r'\b(je|nous|notre|nos|mon|ma|mes|moi)\b', text, re.IGNORECASE))

    personal_density = personal_hits / sc if sc > 0 else 0
    personal_pronoun_ratio = personal_pronouns / sc if sc > 0 else 0
    personal_features = [norm(personal_density, 0, 2), norm(personal_pronoun_ratio, 0, 0.3),
                         norm(personal_hits, 0, 10)]

    # ── MODULE 8: Paraphrase IA ──────────────────────────────────
    if ar:
        nom_count = sum(len(re.findall(re.escape(n), text, re.IGNORECASE)) for n in AR_NOMINALIZATIONS)
        weak_verb_count = sum(len(re.findall(re.escape(v), text, re.IGNORECASE)) for v in AR_WEAK_VERBS)
        reform_count = sum(len(re.findall(re.escape(r), text, re.IGNORECASE)) for r in AR_REFORMULATIONS)
    else:
        nom_count = len(re.findall(r'\b(la mise en œuvre|la mise en place|la prise en charge|l\'optimisation de|l\'amélioration de)\b', text, re.IGNORECASE))
        weak_verb_count = len(re.findall(r'\b(contribuer à|permettre de|viser à|tendre à|avoir pour (but|objectif))\s+(l\'|la|le|les|une|un)\b', text, re.IGNORECASE))
        reform_count = len(re.findall(r'\b(autrement dit|en d\'autres termes|c\'est-à-dire)\b', text, re.IGNORECASE))

    para_phrase_density = (nom_count + weak_verb_count + reform_count) / sc if sc > 0 else 0
    paraphrase_features = [norm(para_phrase_density, 0, 0.5), norm(nom_count + weak_verb_count + reform_count, 0, 5)]

    # ── MODULE 9: Style fingerprint ──────────────────────────────
    repetition_rate = 1 - hap / wc if wc > 0 else 0
    style_features = [norm(repetition_rate, 0, 0.8), norm(ttr, 0.3, 0.9)]

    # ── Assemble 38-dim vector (heuristicScores = [0]*7) ─────────
    hs = [0.0] * 7
    flat = (
        [s / 100 for s in hs] +
        syn + lex + pat + struct_features +
        semantic_features + personal_features +
        paraphrase_features + style_features
    )

    assert len(flat) == 38, f"Expected 38 features, got {len(flat)}"
    return flat


def load_corpus(base_dir: str) -> tuple[list[list[float]], list[int], list[str]]:
    X: list[list[float]] = []
    y: list[int] = []
    langs: list[str] = []

    corpus_dir = Path(base_dir) / "datasets" / "v3"
    files = sorted(corpus_dir.glob("S-*.json"))
    if not files:
        # Try alternate location
        corpus_dir = Path(base_dir) / "datasets" / "v3"
        files = sorted(corpus_dir.glob("S-*.json"))

    for f in files:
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
    print("  UnRobot ONNX v3 Export — XGBoost → ONNX (38-dim enriched)")
    print("  Feature extraction aligned with featureExtractor.ts (Arabic)")
    print("=" * 64)

    base_dir = str(Path(__file__).parent.parent)

    # 1. Load corpus
    print("\n[1/4] Loading corpus...")
    X, y, langs = load_corpus(base_dir)
    X_arr = np.array(X, dtype=np.float32)
    y_arr = np.array(y, dtype=np.int32)

    ai_count = int(y_arr.sum())
    human_count = len(y_arr) - ai_count
    print(f"\n  Total: {len(y_arr)} ({human_count} human, {ai_count} AI)")

    # Count per language
    lang_arr = np.array(langs)
    print("  Per language:")
    for lang in sorted(set(langs)):
        mask = lang_arr == lang
        n_ai = int(y_arr[mask].sum())
        n_human = int(mask.sum()) - n_ai
        print(f"    {lang}: {int(mask.sum())} ({n_human} human, {n_ai} AI)")

    # 2. Train XGBoost on ALL data with CV
    print("\n[2/4] Training XGBoost with 5-fold CV...")
    from xgboost import XGBClassifier
    from sklearn.metrics import accuracy_score, f1_score, roc_auc_score, precision_score, recall_score
    from sklearn.model_selection import StratifiedKFold

    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    fold_metrics = []
    for fold, (train_idx, test_idx) in enumerate(skf.split(X_arr, y_arr)):
        X_train, X_test = X_arr[train_idx], X_arr[test_idx]
        y_train, y_test = y_arr[train_idx], y_arr[test_idx]
        model = XGBClassifier(
            n_estimators=200, max_depth=5, learning_rate=0.05,
            subsample=0.8, colsample_bytree=0.8,
            reg_alpha=0.1, reg_lambda=1.0, random_state=42,
            use_label_encoder=False, eval_metric="logloss", verbosity=0,
        )
        model.fit(X_train, y_train)
        y_pred = model.predict(X_test)
        y_prob = model.predict_proba(X_test)[:, 1]
        f1 = f1_score(y_test, y_pred, zero_division=0)
        prec = precision_score(y_test, y_pred, zero_division=0)
        rec = recall_score(y_test, y_pred, zero_division=0)
        try:
            auc = roc_auc_score(y_test, y_prob)
        except ValueError:
            auc = 0.0
        fold_metrics.append({
            "fold": fold + 1, "f1": round(float(f1), 4),
            "precision": round(float(prec), 4), "recall": round(float(rec), 4),
            "auc": round(float(auc), 4),
        })
        print(f"  Fold {fold + 1}: F1={f1:.4f} P={prec:.4f} R={rec:.4f} AUC={auc:.4f}")

    # Final model on ALL data
    print("  Training final model on all data...")
    final_model = XGBClassifier(
        n_estimators=200, max_depth=5, learning_rate=0.05,
        subsample=0.8, colsample_bytree=0.8,
        reg_alpha=0.1, reg_lambda=1.0, random_state=42,
        use_label_encoder=False, eval_metric="logloss", verbosity=0,
    )
    final_model.fit(X_arr, y_arr)

    # 3. Export ONNX via onnxmltools
    print("\n[3/4] Exporting to ONNX via onnxmltools...")
    try:
        import onnxmltools
        from onnxmltools.convert.common.data_types import FloatTensorType

        initial_type = [("float_input", FloatTensorType([None, 38]))]

        onnx_model = onnxmltools.convert_xgboost(
            final_model,
            initial_types=initial_type,
            target_opset=15,
        )

        # Post-process: set model metadata
        onnx_model.ir_version = 8
        onnx_model.producer_name = "unrobot-xgboost-export"
        onnx_model.model_version = 3
        onnx_model.doc_string = (
            "UnRobot AI Text Detector v3 — XGBoost classifier "
            "(38-dim enriched features, Arabic-aligned, "
            "FR+EN+AR training data)"
        )

        # Validate the model
        import onnx
        onnx.checker.check_model(onnx_model)

        model_dir = Path(base_dir) / "public" / "models"
        model_dir.mkdir(parents=True, exist_ok=True)
        onnx_path = model_dir / "ai-detector-v3.onnx"

        with open(onnx_path, "wb") as f:
            f.write(onnx_model.SerializeToString())

        size_kb = onnx_path.stat().st_size / 1024
        print(f"  ✓ Exported: {onnx_path} ({size_kb:.1f} KB)")
        print(f"  ✓ ONNX validated successfully")
        print(f"  ✓ Inputs: {onnx_model.graph.input[0].name} {onnx_model.graph.input[0].type.tensor_type.elem_type}")
        print(f"  ✓ Outputs: {[o.name for o in onnx_model.graph.output]}")
        onnx_success = True
    except Exception as e:
        print(f"  ✗ ONNX export failed: {e}")
        import traceback
        traceback.print_exc()
        onnx_success = False

    # Gzip the model
    if onnx_success:
        import gzip
        gz_path = model_dir / "ai-detector-v3.onnx.gz"
        with open(onnx_path, "rb") as f_in:
            with gzip.open(gz_path, "wb") as f_out:
                f_out.write(f_in.read())
        gz_kb = gz_path.stat().st_size / 1024
        print(f"  ✓ Gzipped: {gz_path} ({gz_kb:.1f} KB)")

    # 4. Verify the ONNX model with onnxruntime
    if onnx_success:
        print("\n  Verifying ONNX inference...")
        try:
            import onnxruntime as ort
            sess = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
            test_input = np.random.rand(1, 38).astype(np.float32)
            input_name = sess.get_inputs()[0].name
            result = sess.run(None, {input_name: test_input})
            print(f"  ✓ Inference test passed: input={input_name}, output shapes={[r.shape for r in result]}")
        except ImportError:
            print("  ⚠ onnxruntime not installed, skipping verification")
        except Exception as e:
            print(f"  ⚠ Verification failed: {e}")

    # 5. Per-language metrics + report
    print("\n[4/4] Generating report...")
    avg_f1 = np.mean([m["f1"] for m in fold_metrics])
    avg_auc = np.mean([m["auc"] for m in fold_metrics])

    per_lang: dict[str, dict] = {}
    for lang in sorted(set(langs)):
        mask = np.array([l == lang for l in langs])
        X_lang = X_arr[mask]
        y_lang = y_arr[mask]
        if len(y_lang) < 10:
            continue
        y_pred_lang = final_model.predict(X_lang)
        try:
            y_prob_lang = final_model.predict_proba(X_lang)[:, 1]
            auc_lang = float(roc_auc_score(y_lang, y_prob_lang))
        except (ValueError, IndexError):
            auc_lang = 0.0
        per_lang[lang] = {
            "n": int(mask.sum()),
            "ai": int(y_lang.sum()),
            "human": int(len(y_lang) - y_lang.sum()),
            "accuracy": round(float(accuracy_score(y_lang, y_pred_lang)), 4),
            "precision": round(float(precision_score(y_lang, y_pred_lang, zero_division=0)), 4),
            "recall": round(float(recall_score(y_lang, y_pred_lang, zero_division=0)), 4),
            "f1": round(float(f1_score(y_lang, y_pred_lang, zero_division=0)), 4),
            "auc": round(auc_lang, 4),
        }

    # Per-language calibration thresholds (optimal F1 threshold search)
    print("\n  Optimal threshold calibration:")
    calibration: dict[str, dict] = {}
    for lang, m in per_lang.items():
        mask = np.array([l == lang for l in langs])
        X_lang = X_arr[mask]
        y_lang = y_arr[mask]
        if len(y_lang) < 20:
            continue
        try:
            y_prob = final_model.predict_proba(X_lang)[:, 1]
        except (ValueError, IndexError):
            continue

        best_f1 = 0
        best_thresh = 0.5
        for t_int in range(5, 96, 5):
            t = t_int / 100.0
            y_p = (y_prob >= t).astype(int)
            f1_t = f1_score(y_lang, y_p, zero_division=0)
            if f1_t > best_f1:
                best_f1 = f1_t
                best_thresh = t

        # Fine-tune around best
        for t_int_10 in range(max(5, int(best_thresh * 100) - 10),
                               min(96, int(best_thresh * 100) + 11)):
            t = t_int_10 / 100.0
            y_p = (y_prob >= t).astype(int)
            f1_t = f1_score(y_lang, y_p, zero_division=0)
            if f1_t > best_f1:
                best_f1 = f1_t
                best_thresh = t

        calibration[lang] = {
            "threshold": round(best_thresh, 2),
            "f1": round(float(best_f1), 4),
            "n": m["n"],
        }
        print(f"    {lang}: threshold={best_thresh:.2f} F1={best_f1:.4f} (n={m['n']})")

    report = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "model": "XGBoost",
        "version": "v3.0",
        "feature_dim": 38,
        "feature_notes": "Enriched Arabic-aligned features, mirrors featureExtractor.ts",
        "total_samples": len(y_arr),
        "ai_samples": int(y_arr.sum()),
        "human_samples": int(len(y_arr) - y_arr.sum()),
        "cv_folds": 5,
        "avg_metrics": {
            "f1": round(float(avg_f1), 4),
            "auc": round(float(avg_auc), 4),
        },
        "fold_metrics": fold_metrics,
        "per_language": per_lang,
        "calibration": calibration,
        "onnx_exported": onnx_success,
        "onnx_model": "ai-detector-v3.onnx",
        "onnx_size_kb": round(Path(base_dir, "public", "models", "ai-detector-v3.onnx").stat().st_size / 1024, 1) if onnx_success else 0,
        "corpora_used": ["S-001", "S-002", "S-003", "S-004", "S-005", "S-006", "S-007", "S-008"],
    }

    report_path = Path(base_dir) / "scripts" / "ml-training-report.json"
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"  Report: {report_path}")

    # Also write calibration JSON for the TS calibration module
    cal_path = Path(base_dir) / "scripts" / "ml-per-language-calibration.json"
    cal_path.write_text(json.dumps(calibration, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"  Calibration: {cal_path}")

    print("\n" + "=" * 64)
    print(f"  XGBoost v3.0 → ONNX export COMPLETE")
    print(f"  F1={avg_f1:.4f}  AUC={avg_auc:.4f}  ONNX={'✓' if onnx_success else '✗'}")
    print("=" * 64)
    for lang, m in per_lang.items():
        cal = calibration.get(lang, {})
        thresh = cal.get("threshold", "N/A")
        print(f"  {lang}: n={m['n']} F1={m['f1']:.4f} AUC={m['auc']:.4f} threshold={thresh}")


if __name__ == "__main__":
    main()