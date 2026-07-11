#!/usr/bin/env python3
"""
Per-language ML calibration — Compute optimal detection thresholds
for FR, EN, and AR using the XGBoost v2.1 model.

Uses the ONNX model to get probabilities, then finds the threshold
that maximizes F1 for each language independently.

Output:
  - src/lib/ml/perLanguageThresholds.ts
"""

import json
import math
import re
import sys
import time
from pathlib import Path

import numpy as np

# ── Feature extraction (same as export-onnx-v2.py, includes Arabic) ─

WORD_RE = re.compile(r'[\wàâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ]+', re.UNICODE | re.IGNORECASE)
AR_WORD_RE = re.compile(r'[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+', re.UNICODE)

GP = ["il est important", "il convient", "dans le monde", "à l'ère du", "en conclusion",
      "force est de constater", "in today's", "it is important", "plays a crucial role",
      "delve into", "من الجدير بالذكر", "يجدر بالذكر", "من الجدير بالذكر", "في هذا السياق",
      "يسهم في", "من ناحية", "لا يمكن إنكار"]
CA = ["certainement", "évidemment", "absolument", "incontestablement",
      "certainly", "obviously", "absolutely", "undoubtedly",
      "بالتأكيد", "بالطبع", "بكل تأكيد"]
LM = ["premièrement", "deuxièmement", "troisièmement", "ensuite", "enfin",
      "firstly", "secondly", "thirdly", "lastly", "finally",
      "أولا", "ثانيا", "ثالثا", "أخيرا"]

WEIGHTED_CONNECTORS = [
    ("en effet", 3), ("il convient de noter", 3), ("par ailleurs", 2),
    ("de plus", 1.5), ("en outre", 2), ("par conséquent", 2),
    ("cependant", 1.5), ("toutefois", 1.5), ("néanmoins", 1.5),
    ("however", 2), ("moreover", 2), ("furthermore", 2),
    ("therefore", 1.5), ("nevertheless", 1.5), ("in addition", 1),
    ("بالإضافة إلى ذلك", 2), ("من ناحية أخرى", 1.5), ("علاوة على ذلك", 2),
    ("في هذا الإطار", 2), ("من هذا المنطلق", 2),
]

SENTENCE_SPLIT_RE = re.compile(r'(?<=[.!?؟。！؟])\s+')


def is_arabic(text):
    ar_chars = len(AR_WORD_RE.findall(text))
    total = len(WORD_RE.findall(text))
    if total == 0:
        return ar_chars > 5
    return ar_chars > total * 0.3


def norm(v, mn, mx):
    r = mx - mn
    return max(0.0, min(1.0, (v - mn) / r)) if r > 0 else 0.5


def extract_features(text):
    ar = is_arabic(text)
    sents = [s for s in SENTENCE_SPLIT_RE.split(text) if len(s.strip()) > 10]
    wds = [w.lower() for w in WORD_RE.findall(text)]
    if not wds:
        wds = [w for w in AR_WORD_RE.findall(text)]
    wc = len(wds)
    sc = len(sents)
    if wc < 20 or sc < 2:
        return [0.5] * 38

    sl = [len(s.strip().split()) for s in sents]
    avg = sum(sl) / sc
    mx_val = max(sl)
    mn_val = min(sl)
    var = sum((b - avg) ** 2 for b in sl) / sc
    sd = math.sqrt(var)
    qr = sum(1 for s in sents if s.strip().endswith("?") or s.strip().endswith("؟")) / sc
    awl = sum(len(w) for w in wds) / wc
    pr = 0 if ar else (sc > 0 and len(re.findall(r'\b(was|were|been|being)\s+\w+ed\b', text, re.I)) / sc)

    syn = [norm(avg, 3, 40), norm(mx_val, 5, 80), norm(mn_val, 1, 15),
           norm(sd, 0, 15), norm(qr, 0, 0.5), norm(awl, 2, 8), norm(pr, 0, 0.3)]

    uw = set(wds)
    ttr = len(uw) / wc
    freq = {}
    for w in wds:
        freq[w] = freq.get(w, 0) + 1
    hap = sum(1 for v in freq.values() if v == 1)
    hr = hap / wc

    fw = set(["le", "la", "les", "de", "des", "un", "une", "et", "à", "en",
              "que", "qui", "dans", "pour", "est", "ce", "il", "elle", "ne", "pas",
              "se", "son", "sa", "the", "of", "and", "to", "in", "is", "a",
              "it", "that", "this", "for", "on", "with", "as", "be", "are",
              "was", "were", "not", "في", "من", "إلى", "على", "أن", "هذا", "التي",
              "الذي", "و", "لا", "ما", "قد", "بين", "عن", "مع", "كل", "بعد"])
    fwr = sum(1 for w in wds if w in fw) / wc

    bg = set()
    for i in range(len(wds) - 1):
        bg.add(f"{wds[i]}|{wds[i + 1]}")
    bd = len(bg) / (wc - 1) if wc > 1 else 0
    dd = len(re.findall(r'\d', text)) / wc

    lex = [norm(ttr, 0.2, 0.8), norm(hr, 0, 0.8), norm(fwr, 0.2, 0.6),
           norm(bd, 0.3, 1), norm(dd, 0, 0.15), norm(1 / math.sqrt(wc) if wc > 0 else 0, 0, 0.5)]

    weighted_conn_count = 0
    for connector, weight in WEIGHTED_CONNECTORS:
        weighted_conn_count += len(re.findall(re.escape(connector), text, re.I)) * weight
    cd = weighted_conn_count / wc

    gd_count = sum(len(re.findall(re.escape(p), text, re.I)) for p in GP)
    gd = gd_count / sc

    cad_count = sum(len(re.findall(r'\b' + re.escape(a) + r'\b', text, re.I)) for a in CA)
    cad = cad_count / sc

    lm_list = ["أولا", "ثانيا", "ثالثا", "أخيرا"] if ar else ["premièrement", "deuxièmement", "troisièmement", "ensuite", "enfin", "firstly", "secondly", "thirdly", "lastly", "finally"]
    lm_count = sum(len(re.findall(re.escape(m), text, re.I)) for m in lm_list)
    ld = lm_count / sc

    pat = [norm(cd, 0, 0.08), norm(gd, 0, 0.15), norm(cad, 0, 0.1), norm(ld, 0, 0.1)]

    paras = [p for p in text.split('\n\n') if p.strip()]
    para_cv = 0
    if len(paras) >= 3:
        pl = [len(p.strip().split()) for p in paras]
        pavg = sum(pl) / len(pl)
        pvar = sum((b - pavg) ** 2 for b in pl) / len(pl)
        para_cv = math.sqrt(pvar) / pavg if pavg > 0 else 0

    struct_features = [norm(para_cv, 0, 0.6), 0, norm(lm_count, 0, 3), norm(len(paras), 1, 15)]

    suspicious_pairs = 0
    for i in range(1, len(sents)):
        a = WORD_RE.findall(sents[i - 1].lower())
        b = WORD_RE.findall(sents[i].lower())
        if len(a) < 3 or len(b) < 3:
            continue
        bg_a = set(f"{a[j]}|{a[j+1]}" for j in range(len(a) - 1))
        bg_b = set(f"{b[j]}|{b[j+1]}" for j in range(len(b) - 1))
        inter = len(bg_a & bg_b)
        union = len(bg_a | bg_b)
        if union > 0 and inter / union > 0.4:
            suspicious_pairs += 1

    sem_rep = suspicious_pairs / (sc - 1) if sc > 1 else 0
    semantic_features = [norm(sem_rep, 0, 0.3), norm(suspicious_pairs, 0, 3), norm(suspicious_pairs / sc if sc > 1 else 0, 0, 0.2)]

    personal_features = [0.5, 0.5, 0.5]  # placeholders
    paraphrase_features = [0.5, 0.5]  # placeholders
    style_features = [norm(1 - hap / wc, 0, 0.8), norm(ttr, 0.3, 0.9)]

    hs = [0.0] * 7
    flat = (
        [s / 100 for s in hs] + syn + lex + pat + struct_features +
        semantic_features + personal_features + paraphrase_features + style_features
    )
    return flat


def load_corpus(base_dir):
    X, y, langs = [], [], []
    corpus_dir = Path(base_dir) / "datasets" / "v3"
    for f in sorted(corpus_dir.glob("S-*.json")):
        if any(x in f.name for x in ["manifest", "calibration", "structure"]):
            continue
        data = json.loads(f.read_text("utf-8"))
        if not isinstance(data, list):
            data = [data]
        for entry in data:
            text = entry.get("text", "")
            if len(text) < 150:
                continue
            source = entry.get("source", "human")
            label = 1 if source == "ai" else 0
            corpus_id = entry.get("corpusId", "")
            if corpus_id.startswith("S-004") or corpus_id.startswith("S-005"):
                label = 1
            X.append(extract_features(text))
            y.append(label)
            langs.append(entry.get("language", "en"))
    return np.array(X, np.float32), np.array(y, np.int32), np.array(langs)


def find_optimal_threshold(y_true, y_prob):
    """Find threshold that maximizes F1."""
    best_f1, best_th = 0, 0.5
    for th in np.arange(0.10, 0.90, 0.01):
        y_pred = (y_prob >= th).astype(int)
        tp = ((y_pred == 1) & (y_true == 1)).sum()
        fp = ((y_pred == 1) & (y_true == 0)).sum()
        fn = ((y_pred == 0) & (y_true == 1)).sum()
        prec = tp / (tp + fp) if (tp + fp) > 0 else 0
        rec = tp / (tp + fn) if (tp + fn) > 0 else 0
        f1 = 2 * prec * rec / (prec + rec) if (prec + rec) > 0 else 0
        if f1 > best_f1:
            best_f1, best_th = f1, th
    return round(best_th, 2), round(best_f1, 4)


def main():
    print("=" * 60)
    print("  Per-Language ML Calibration")
    print("=" * 60)

    base_dir = str(Path(__file__).parent.parent)
    X, y, langs = load_corpus(base_dir)

    try:
        import onnxruntime as ort
        sess = ort.InferenceSession(str(Path(base_dir) / "public" / "models" / "ai-detector-v2.onnx"),
                                     providers=["CPUExecutionProvider"])
        input_name = sess.get_inputs()[0].name
        y_prob_all = sess.run(None, {input_name: X})[1][:, 1]
        print("  Using ONNX XGBoost v2.1 for probabilities")
    except Exception as e:
        from xgboost import XGBClassifier
        model = XGBClassifier(n_estimators=200, max_depth=5, learning_rate=0.05,
                               subsample=0.8, colsample_bytree=0.8, reg_alpha=0.1, reg_lambda=1.0,
                               random_state=42, use_label_encoder=False, eval_metric="logloss", verbosity=0)
        model.fit(X, y)
        y_prob_all = model.predict_proba(X)[:, 1]
        print(f"  Using sklearn XGBoost fallback ({e})")

    # Per-language calibration
    results = {}
    for lang in sorted(set(langs)):
        mask = langs == lang
        y_lang = y[mask]
        prob_lang = y_prob_all[mask]
        if len(y_lang) < 20:
            print(f"  {lang}: n={len(y_lang)} — SKIPPED (too few samples)")
            continue

        threshold, f1 = find_optimal_threshold(y_lang, prob_lang)
        y_pred = (prob_lang >= threshold).astype(int)
        tp = ((y_pred == 1) & (y_lang == 1)).sum()
        fp = ((y_pred == 1) & (y_lang == 0)).sum()
        fn = ((y_pred == 0) & (y_lang == 1)).sum()
        tn = ((y_pred == 0) & (y_lang == 0)).sum()
        prec = tp / (tp + fp) if (tp + fp) > 0 else 0
        rec = tp / (tp + fn) if (tp + fn) > 0 else 0
        acc = (tp + tn) / len(y_lang)

        # Cohen's d between human and AI probability distributions
        human_probs = prob_lang[y_lang == 0]
        ai_probs = prob_lang[y_lang == 1]
        d = 0
        if len(human_probs) > 0 and len(ai_probs) > 0 and human_probs.std() > 0:
            pooled_std = math.sqrt(
                ((len(human_probs) - 1) * human_probs.std() ** 2 +
                 (len(ai_probs) - 1) * ai_probs.std() ** 2) / (len(human_probs) + len(ai_probs) - 2)
            )
            if pooled_std > 0:
                d = abs(human_probs.mean() - ai_probs.mean()) / pooled_std

        results[lang] = {
            "n": int(len(y_lang)),
            "ai": int(y_lang.sum()),
            "human": int(len(y_lang) - y_lang.sum()),
            "threshold": threshold,
            "thresholdPercent": round(threshold * 100),
            "f1": round(f1, 4),
            "precision": round(prec, 4),
            "recall": round(rec, 4),
            "accuracy": round(float(acc), 4),
            "cohensD": round(float(d), 4),
            "meanProbAI": round(float(ai_probs.mean()), 4) if len(ai_probs) > 0 else 0,
            "meanProbHuman": round(float(human_probs.mean()), 4) if len(human_probs) > 0 else 0,
        }
        print(f"  {lang}: n={len(y_lang)} threshold={threshold} F1={f1:.4f} ACC={acc:.4f} d={d:.3f}")

    # Generate TypeScript file
    ts = """/**
 * Per-language ML calibration thresholds for the XGBoost v2.1 model.
 * Generated by scripts/calibrate-per-language-ml.py
 * 
 * Each language has an optimal probability threshold that maximizes F1.
 * Use: if (lang === 'ar') threshold = AR_THRESHOLD; else FR/EN.
 *
 * Timestamp: TIMESTAMP
 */

export interface PerLangMLCalibration {
  language: string;
  threshold: number;      // Probability threshold (0-1)
  thresholdPercent: number; // Score threshold (0-100)
  f1: number;
  precision: number;
  recall: number;
  accuracy: number;
  cohensD: number;
  n: number;
  meanProbAI: number;
  meanProbHuman: number;
}

export const PER_LANG_ML_CALIBRATION: Record<string, PerLangMLCalibration> = CALIBRATION_DATA;

// Quick lookup
export function getMLThreshold(language: string): number {
  const cal = PER_LANG_ML_CALIBRATION[language];
  return cal ? cal.threshold : 0.5; // default 50%
}
""".replace("TIMESTAMP", time.strftime("%Y-%m-%dT%H:%M:%SZ"))

    # Build calibration data as JS object
    cal_lines = []
    for lang, data in results.items():
        cal_lines.append(f'  {lang}: {{')
        for k, v in data.items():
            cal_lines.append(f'    {k}: {v},')
        cal_lines.append('  },')

    ts = ts.replace("CALIBRATION_DATA", "{\n" + "\n".join(cal_lines) + "\n}")

    out_path = Path(base_dir) / "src" / "lib" / "ml" / "perLanguageThresholds.ts"
    out_path.write_text(ts, encoding="utf-8")
    print(f"\n  Written: {out_path}")

    # Also update JSON report
    report_path = Path(base_dir) / "scripts" / "ml-per-language-calibration.json"
    report_path.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"  Report: {report_path}")


if __name__ == "__main__":
    main()