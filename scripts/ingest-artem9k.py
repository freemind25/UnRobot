#!/usr/bin/env python3
"""
Ingest artem9k/ai-text-detection-pile into UnRobot corpus format (S-006.json).
Memory-efficient: reads parquet in batches via PyArrow, never loads full shard.
"""

import json
import os
import random
from collections import Counter
from datetime import datetime, timezone

import pyarrow.parquet as pq
from huggingface_hub import hf_hub_download

# ── Config ──
TARGET_HUMAN = 750
TARGET_AI = 750
MIN_WORDS = 100
MAX_WORDS = 10000
OUTPUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'datasets', 'v3')
CACHE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'datasets', '_cache', 'artem9k')
CORPUS_ID = "S-006"
BATCH_SIZE = 5000

random.seed(42)

SHARD_HUMAN = "data/train-00000-of-00007-bc5952582e004d67.parquet"
SHARD_AI = "data/train-00006-of-00007-3d8a471ba0cf1c8d.parquet"


def scan_shard(filepath, target, source_filter=None):
    """Scan a parquet shard in batches, collect (source, text, wc) tuples."""
    collected = []
    pf = pq.ParquetFile(filepath)
    total_rows = pf.metadata.num_rows
    print(f"    Scanning {total_rows:,} rows...", end=" ", flush=True)
    
    for batch in pf.iter_batches(batch_size=BATCH_SIZE, columns=['source', 'text']):
        sources = batch.column('source').to_pylist()
        texts = batch.column('text').to_pylist()
        
        for src, txt in zip(sources, texts):
            if source_filter and src != source_filter:
                continue
            wc = len(txt.split())
            if wc < MIN_WORDS:
                continue
            if wc > MAX_WORDS:
                txt = ' '.join(txt.split()[:MAX_WORDS])
                wc = MAX_WORDS
            collected.append((str(src), txt, wc))
            
            if len(collected) >= target * 2:  # oversample
                print(f"found {len(collected)} candidates, stopping early")
                return collected
    
    print(f"found {len(collected)} candidates")
    return collected


def main():
    print("=== artem9k/ai-text-detection-pile → UnRobot S-006 ===\n")
    
    # Phase 1: Human entries from shard 0
    print("Phase 1: Human entries (shard 0)...")
    shard0 = os.path.join(CACHE_DIR, SHARD_HUMAN.replace("data/", ""))
    if not os.path.exists(shard0):
        shard0 = os.path.join(CACHE_DIR, SHARD_HUMAN)
    if not os.path.exists(shard0):
        print(f"  Downloading {SHARD_HUMAN}...")
        shard0 = hf_hub_download("artem9k/ai-text-detection-pile", SHARD_HUMAN,
                                  repo_type="dataset", local_dir=CACHE_DIR)
    
    human_raw = scan_shard(shard0, TARGET_HUMAN, source_filter="human")
    random.shuffle(human_raw)
    human_sampled = human_raw[:TARGET_HUMAN]
    print(f"  Sampled: {len(human_sampled)} human entries\n")
    
    # Phase 2: AI entries from shard 6
    print("Phase 2: AI entries (shard 6)...")
    ai_shard = os.path.join(CACHE_DIR, SHARD_AI.replace("data/", ""))
    if not os.path.exists(ai_shard):
        ai_shard = os.path.join(CACHE_DIR, SHARD_AI)
    if not os.path.exists(ai_shard):
        print(f"  Downloading {SHARD_AI}...")
        ai_shard = hf_hub_download("artem9k/ai-text-detection-pile", SHARD_AI,
                                  repo_type="dataset", local_dir=CACHE_DIR)
    
    ai_all = scan_shard(ai_shard, TARGET_AI * 2)
    ai_source_counts = Counter()
    for s, _, _ in ai_all:
        ai_source_counts[s] += 1
    print(f"  AI sources: {dict(ai_source_counts)}")
    
    # Sample AI entries
    random.shuffle(ai_all)
    ai_sampled = ai_all[:TARGET_AI]
    print(f"  Sampled: {len(ai_sampled)} AI entries\n")
    
    # Phase 3: Convert
    print("Phase 3: Converting to UnRobot format...")
    entries = []
    eid = 0
    now = datetime.now(timezone.utc).isoformat()
    
    for src, txt, wc in human_sampled:
        sc = len([s for s in txt.split('.') if s.strip()])
        entries.append({
            "id": f"{CORPUS_ID}-hum-{eid:04d}",
            "corpusId": CORPUS_ID,
            "source": "human",
            "domain": "essay",
            "language": "en",
            "text": txt.strip(),
            "metadata": {
                "wordCount": wc, "sentenceCount": sc, "charCount": len(txt),
                "collectedAt": now, "collectedBy": "artem9k-ingest",
                "sourceUrl": "https://huggingface.co/datasets/artem9k/ai-text-detection-pile",
                "qualityFlag": "synthetic", "originalSource": "human",
            }
        })
        eid += 1
    
    ai_model_counts = Counter()
    for src, txt, wc in ai_sampled:
        sc = len([s for s in txt.split('.') if s.strip()])
        ai_model_counts[src] += 1
        entries.append({
            "id": f"{CORPUS_ID}-ai-{eid:04d}",
            "corpusId": CORPUS_ID,
            "source": "ai",
            "domain": "essay",
            "language": "en",
            "text": txt.strip(),
            "metadata": {
                "wordCount": wc, "sentenceCount": sc, "charCount": len(txt),
                "collectedAt": now, "collectedBy": "artem9k-ingest",
                "sourceUrl": "https://huggingface.co/datasets/artem9k/ai-text-detection-pile",
                "qualityFlag": "synthetic", "aiModel": src,
            }
        })
        eid += 1
    
    # Phase 4: Save
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    out = os.path.join(OUTPUT_DIR, f"{CORPUS_ID}.json")
    with open(out, 'w', encoding='utf-8') as f:
        json.dump(entries, f, ensure_ascii=False, indent=2)
    
    total_words = sum(e['metadata']['wordCount'] for e in entries)
    fsize = os.path.getsize(out) / 1024 / 1024
    
    # Phase 5: Manifest
    manifest = {
        "corpusId": CORPUS_ID,
        "currentSize": len(entries),
        "targetSize": len(entries),
        "language": ["en"],
        "stats": {
            "totalWords": total_words,
            "avgWordCount": round(total_words / len(entries), 1),
            "languageDistribution": {"en": len(entries)},
            "domainDistribution": {"essay": len(entries)},
            "sourceDistribution": {"human": len(human_sampled), "ai": len(ai_sampled)},
            "qualityDistribution": {"synthetic": len(entries)},
            "aiModelDistribution": dict(ai_model_counts),
        },
        "name": "Corpus AI Text Detection Pile (artem9k)",
        "description": "AI text detection dataset (HuggingFace artem9k/ai-text-detection-pile, MIT). Human essays + AI essays (GPT2, GPT3, ChatGPT, GPTJ).",
        "version": "1.0.0",
        "provenance": {
            "sourceUrl": "https://huggingface.co/datasets/artem9k/ai-text-detection-pile",
            "license": "MIT",
            "ingestedAt": now,
            "ingestScript": "scripts/ingest-artem9k.py",
        }
    }
    
    mpath = os.path.join(OUTPUT_DIR, f"{CORPUS_ID}-manifest.json")
    with open(mpath, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    
    print(f"\n{'='*50}")
    print(f"S-006 Corpus Summary")
    print(f"{'='*50}")
    print(f"  Entries: {len(entries)} ({len(human_sampled)}H + {len(ai_sampled)}AI)")
    print(f"  Words: {total_words:,} (avg {total_words//len(entries)})")
    print(f"  AI models: {dict(ai_model_counts)}")
    print(f"  Files: {fsize:.1f} MB")


if __name__ == "__main__":
    main()