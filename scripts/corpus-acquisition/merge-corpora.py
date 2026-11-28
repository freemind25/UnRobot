#!/usr/bin/env python3
"""
Corpus Merger: Combine all source files into unified V3 corpus files.

Merges:
  S-001: archive.org (122) + HuggingFace Wikipedia (200) → S-001.json
  S-002: archive.org (51) + HuggingFace News (300)     → S-002.json
  S-003: HuggingFace Wikipedia (150) + Python docs (15) → S-003.json
  S-004: Existing (relabel as creative/human)            → S-004-creative.json
  S-005: (placeholder for future humanized AI text)

Also fixes:
  - Re-indexes all entry IDs
  - Deduplicates across sources
  - Generates conformant V3 manifests
  - Relabels S-004 (was mislabeled as AI, actually human creative text)

Usage:
  python merge-corpora.py
  python merge-corpora.py --validate
"""

import json
import hashlib
import sys
import argparse
from datetime import datetime, timezone
from pathlib import Path

BASE_DIR = Path("/home/z/my-project")
DATASETS_DIR = BASE_DIR / "datasets" / "v3"


def load_json(path: Path) -> list[dict]:
    if not path.exists():
        print(f"  [SKIP] {path.name} not found")
        return []
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    if isinstance(data, list):
        print(f"  [LOAD] {path.name}: {len(data)} entries")
        return data
    # Some manifests contain entries under "entries" key
    if isinstance(data, dict) and "entries" in data:
        print(f"  [LOAD] {path.name}: {len(data['entries'])} entries (from .entries)")
        return data["entries"]
    print(f"  [SKIP] {path.name}: unexpected format")
    return []


def deduplicate(entries: list[dict]) -> list[dict]:
    """Deduplicate by first 200 chars hash."""
    seen = set()
    unique = []
    for e in entries:
        text = e.get("text", "")
        if len(text) < 50:
            continue
        h = hashlib.md5(text[:200].encode()).hexdigest()
        if h not in seen:
            seen.add(h)
            unique.append(e)
    removed = len(entries) - len(unique)
    if removed:
        print(f"  [DEDUP] Removed {removed} duplicates")
    return unique


def reindex(entries: list[dict], corpus_id: str, prefix: str) -> list[dict]:
    """Re-index entry IDs and fix corpusId."""
    for i, e in enumerate(entries):
        e["id"] = f"{prefix}-{i:04d}"
        e["corpusId"] = corpus_id
    return entries


def compute_manifest(corpus_id, entries, name, description):
    total_words = sum(e["metadata"]["wordCount"] for e in entries)
    wc = [e["metadata"]["wordCount"] for e in entries] if entries else [0]
    src_d, dom_d, lang_d = {}, {}, {}
    for e in entries:
        src_d[e["source"]] = src_d.get(e["source"], 0) + 1
        dom_d[e["domain"]] = dom_d.get(e["domain"], 0) + 1
        lang_d[e["language"]] = lang_d.get(e["language"], 0) + 1

    # Quality distribution
    qual_d = {}
    for e in entries:
        q = e["metadata"].get("qualityFlag", "unknown")
        qual_d[q] = qual_d.get(q, 0) + 1

    # Collected-by distribution
    col_d = {}
    for e in entries:
        c = e["metadata"].get("collectedBy", "unknown")
        col_d[c] = col_d.get(c, 0) + 1

    targets = {"S-001": 500, "S-002": 500, "S-003": 300, "S-004": 1000, "S-004-creative": 500, "S-005": 300}
    sj = json.dumps(sorted(entries, key=lambda x: x["id"]), ensure_ascii=False)

    return {
        "corpusId": corpus_id,
        "name": name,
        "description": description,
        "version": "2.0.0",
        "language": list(lang_d.keys()),
        "targetSize": targets[corpus_id],
        "currentSize": len(entries),
        "checksum": hashlib.sha256(sj.encode()).hexdigest(),
        "stats": {
            "totalWords": total_words,
            "avgWordCount": total_words / len(entries) if entries else 0,
            "minWordCount": min(wc),
            "maxWordCount": max(wc),
            "avgSentenceCount": sum(e["metadata"]["sentenceCount"] for e in entries) / len(entries) if entries else 0,
            "sourceDistribution": src_d,
            "domainDistribution": dom_d,
            "languageDistribution": lang_d,
            "qualityDistribution": qual_d,
            "collectedByDistribution": col_d,
        },
        "lastUpdated": datetime.now(timezone.utc).isoformat(),
    }


def save_corpus(corpus_id, entries, name, description):
    DATASETS_DIR.mkdir(parents=True, exist_ok=True)
    ep = DATASETS_DIR / f"{corpus_id}.json"
    with open(ep, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False, indent=2)
    print(f"  [SAVE] {ep.name}: {len(entries)} entries, {sum(e['metadata']['wordCount'] for e in entries):,} words")

    m = compute_manifest(corpus_id, entries, name, description)
    mp = DATASETS_DIR / f"{corpus_id}-manifest.json"
    with open(mp, "w", encoding="utf-8") as f:
        json.dump(m, f, ensure_ascii=False, indent=2)
    print(f"  [SAVE] {mp.name}")


def validate_entries(entries: list[dict], corpus_id: str) -> list[str]:
    """Validate entries against V3 schema. Returns list of errors."""
    errors = []
    valid_sources = {"human", "ai", "humanized"}
    valid_domains = {"academic", "journalistic", "technical", "creative", "conversational"}
    valid_languages = {"fr", "en"}
    valid_models = {"gpt-5", "claude", "gemini", "mistral", None}
    valid_humanizers = {"quillbot", "undetectable-ai", None}
    valid_quality = {"verified", "estimated", "synthetic"}

    for i, e in enumerate(entries):
        prefix = f"{e.get('id', f'#{i}')}"
        if e.get("corpusId") != corpus_id:
            errors.append(f"{prefix}: wrong corpusId={e.get('corpusId')}")
        if e.get("source") not in valid_sources:
            errors.append(f"{prefix}: invalid source={e.get('source')}")
        if e.get("domain") not in valid_domains:
            errors.append(f"{prefix}: invalid domain={e.get('domain')}")
        if e.get("language") not in valid_languages:
            errors.append(f"{prefix}: invalid language={e.get('language')}")
        if e.get("source") == "ai" and e.get("llmModel") not in valid_models:
            errors.append(f"{prefix}: ai source but invalid llmModel={e.get('llmModel')}")
        if e.get("source") == "humanized" and e.get("humanizer") not in valid_humanizers:
            errors.append(f"{prefix}: humanized source but invalid humanizer={e.get('humanizer')}")
        text = e.get("text", "")
        if len(text) < 50:
            errors.append(f"{prefix}: text too short ({len(text)} chars)")
        meta = e.get("metadata", {})
        if not meta.get("wordCount"):
            errors.append(f"{prefix}: missing wordCount")
        if not meta.get("collectedAt"):
            errors.append(f"{prefix}: missing collectedAt")
        if meta.get("qualityFlag") not in valid_quality:
            errors.append(f"{prefix}: invalid qualityFlag={meta.get('qualityFlag')}")

    return errors


def main():
    parser = argparse.ArgumentParser(description="Merge corpus source files into unified V3 corpora")
    parser.add_argument("--validate", action="store_true", help="Validate after merge")
    args = parser.parse_args()

    print(f"{'='*60}")
    print("Corpus Merger — Combining all sources")
    print(f"{'='*60}\n")

    all_stats = {}

    # ── S-001: Academic ──
    print("[S-001] Merging academic sources...")
    s001 = []
    s001.extend(load_json(DATASETS_DIR / "S-001.json"))       # archive.org (122)
    s001.extend(load_json(DATASETS_DIR / "S-001-hf.json"))    # HuggingFace Wikipedia (200)
    s001.extend(load_json(DATASETS_DIR / "S-001-opendataloader.json"))  # PDF via OpenDataLoader (local)
    s001.extend(load_json(DATASETS_DIR / "S-001-opendataloader-url.json"))  # PDF via OpenDataLoader (URL)
    s001 = deduplicate(s001)
    s001 = reindex(s001, "S-001", "acad-fr")
    s001.sort(key=lambda x: x["id"])
    save_corpus("S-001", s001,
                "Corpus Académique",
                "Articles académiques français — archive.org + Wikipedia FR (HuggingFace)")
    if args.validate:
        errs = validate_entries(s001, "S-001")
        print(f"  [VALIDATE] {len(errs)} errors" + (f": {errs[:5]}" if errs else " — all clean!"))
    all_stats["S-001"] = {"entries": len(s001), "words": sum(e["metadata"]["wordCount"] for e in s001)}

    # ── S-002: Journalistic ──
    print(f"\n[S-002] Merging journalistic sources...")
    s002 = []
    s002.extend(load_json(DATASETS_DIR / "S-002.json"))       # archive.org (51)
    s002.extend(load_json(DATASETS_DIR / "S-002-hf.json"))    # HuggingFace News (300)
    s002 = deduplicate(s002)
    s002 = reindex(s002, "S-002", "jour-fr")
    s002.sort(key=lambda x: x["id"])
    save_corpus("S-002", s002,
                "Corpus Journalistique",
                "Articles de presse français — archive.org + diverse_french_news (HuggingFace)")
    if args.validate:
        errs = validate_entries(s002, "S-002")
        print(f"  [VALIDATE] {len(errs)} errors" + (f": {errs[:5]}" if errs else " — all clean!"))
    all_stats["S-002"] = {"entries": len(s002), "words": sum(e["metadata"]["wordCount"] for e in s002)}

    # ── S-003: Technical ──
    print(f"\n[S-003] Merging technical sources...")
    s003 = []
    s003.extend(load_json(DATASETS_DIR / "S-003-hf.json"))       # HuggingFace Wikipedia (150)
    s003.extend(load_json(DATASETS_DIR / "S-003-techdocs.json"))  # Python docs (15)
    s003.extend(load_json(DATASETS_DIR / "S-003-opendataloader.json"))  # PDF via OpenDataLoader (local)
    s003.extend(load_json(DATASETS_DIR / "S-003-opendataloader-url.json"))  # PDF via OpenDataLoader (URL)
    s003 = deduplicate(s003)
    s003 = reindex(s003, "S-003", "tech-fr")
    s003.sort(key=lambda x: x["id"])
    save_corpus("S-003", s003,
                "Corpus Technique",
                "Documentation technique française — Wikipedia FR + Python docs FR")
    if args.validate:
        errs = validate_entries(s003, "S-003")
        print(f"  [VALIDATE] {len(errs)} errors" + (f": {errs[:5]}" if errs else " — all clean!"))
    all_stats["S-003"] = {"entries": len(s003), "words": sum(e["metadata"]["wordCount"] for e in s003)}

    # ── S-004: Skip if contains AI entries, else relabel old human/creative data ──
    s004_raw = load_json(DATASETS_DIR / "S-004.json")
    has_ai_entries = any(e.get("source") == "ai" for e in s004_raw) if s004_raw else False
    
    if has_ai_entries:
        print(f"\n[S-004] Contains {len(s004_raw)} AI-generated entries — skipping relabel.")
        ai_words = sum(e["metadata"]["wordCount"] for e in s004_raw)
        all_stats["S-004"] = {"entries": len(s004_raw), "words": ai_words}
    elif s004_raw:
        print(f"\n[S-004] Relabeling existing data as human/creative...")
        for e in s004_raw:
            e["source"] = "human"
            e["domain"] = "creative"
            e["llmModel"] = None
            e["humanizer"] = None
        s004 = deduplicate(s004_raw)
        s004 = reindex(s004, "S-004-creative", "creat-fr")
        s004.sort(key=lambda x: x["id"])
        # Save as S-004-creative.json (the original S-004 slot is reserved for AI text)
        save_corpus("S-004-creative", s004,
                    "Corpus Créatif (reclassifié)",
                    "Textes littéraires français d'archive.org — reclassés de S-004 (mal étiqueté) vers creative/human")
        if args.validate:
            errs = validate_entries(s004, "S-004-creative")
            print(f"  [VALIDATE] {len(errs)} errors" + (f": {errs[:5]}" if errs else " — all clean!"))
        all_stats["S-004-creative"] = {"entries": len(s004), "words": sum(e["metadata"]["wordCount"] for e in s004)}

        # Create empty S-004 placeholder for AI-generated text
        empty_manifest = compute_manifest("S-004", [], "Corpus IA Générée",
            "Slot réservé pour le texte généré par IA (GPT-5, Claude, Gemini, Mistral)")
        mp = DATASETS_DIR / "S-004-manifest.json"
        with open(mp, "w", encoding="utf-8") as f:
            json.dump(empty_manifest, f, ensure_ascii=False, indent=2)
        # Empty entries file
        with open(DATASETS_DIR / "S-004.json", "w", encoding="utf-8") as f:
            json.dump([], f)
        print(f"  [S-004] Created empty AI slot (0/1000 target)")
    else:
        print("  [S-004] No existing data to relabel")

    # ── S-005: Placeholder ──
    print(f"\n[S-005] Creating placeholder for humanized AI text...")
    s005_manifest = compute_manifest("S-005", [], "Corpus Humanisé",
        "Slot réservé pour le texte IA humanisé (QuillBot, Undetectable AI)")
    mp5 = DATASETS_DIR / "S-005-manifest.json"
    with open(mp5, "w", encoding="utf-8") as f:
        json.dump(s005_manifest, f, ensure_ascii=False, indent=2)
    with open(DATASETS_DIR / "S-005.json", "w", encoding="utf-8") as f:
        json.dump([], f)
    print(f"  [S-005] Created empty humanized slot (0/300 target)")

    # ── Summary ──
    print(f"\n{'='*60}")
    print("MERGE SUMMARY")
    print(f"{'='*60}")
    total_entries = 0
    total_words = 0
    targets = {"S-001": 500, "S-002": 500, "S-003": 300, "S-004": 1000, "S-005": 300}
    for cid, target in targets.items():
        s = all_stats.get(cid, {"entries": 0, "words": 0})
        total_entries += s["entries"]
        total_words += s["words"]
        pct = (s["entries"] / target * 100) if target else 0
        bar = "█" * int(pct / 5) + "░" * (20 - int(pct / 5))
        print(f"  {cid}: {s['entries']:4d}/{target:4d} ({pct:5.1f}%) {bar}  {s['words']:,} words")
    print(f"  {'TOTAL':8s}: {total_entries:4d}/2600 ({total_entries/2600*100:.1f}%)  {total_words:,} words")
    print(f"{'='*60}")


if __name__ == "__main__":
    main()