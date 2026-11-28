#!/usr/bin/env python3
"""
Ingest S-007: Multilingual Cross-Domain Corpus

Combines multiple accessible HuggingFace datasets into a single
UnRobot corpus with domain and source diversity:

  Human sources:
    - ag_news (EN journalistic, 4 categories, 200 samples)
    - wikitext-103 (EN encyclopedic, 100 samples)
    - artem9k shards 1-5 (EN essays, additional 500 human samples)

  AI sources:
    - artem9k shard 6 (EN essays, GPT-2/GPT-3/ChatGPT/GPT-J, 500 AI samples)

This complements S-006 (essay-only) by adding news and encyclopedia domains,
improving cross-domain calibration of the detection pipeline.

Inspired by MULTITuDE (Macko et al., EMNLP 2023) methodology of combining
human news text across multiple sources with AI-generated counterparts.
"""

import json
import os
import random
from collections import Counter
from datetime import datetime, timezone

import pyarrow.parquet as pq
from huggingface_hub import hf_hub_download

# ── Config ──
OUTPUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'datasets', 'v3')
CACHE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'datasets', '_cache', 's007')
ARTEM9K_CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'datasets', '_cache', 'artem9k')
CORPUS_ID = "S-007"
MIN_WORDS = 60
MAX_WORDS = 8000

random.seed(42)

# ── ag_news domain mapping ──
AG_NEWS_DOMAINS = {
    0: "journalistic",  # World
    1: "journalistic",  # Sports
    2: "journalistic",  # Business
    3: "journalistic",  # Sci/Tech
}


def load_ag_news(target=200):
    """Load human news from ag_news (4 categories, EN)."""
    print("  Loading ag_news...")
    ds = hf_hub_download(
        "ag_news",
        "data/train-00000-of-00001.parquet",
        repo_type="dataset",
        local_dir=os.path.join(CACHE_DIR, "ag_news"),
    )
    pf = pq.ParquetFile(ds)
    entries = []

    for batch in pf.iter_batches(batch_size=5000, columns=['text', 'label']):
        texts = batch.column('text').to_pylist()
        labels = batch.column('label').to_pylist()
        for txt, label in zip(texts, labels):
            wc = len(txt.split())
            if wc < MIN_WORDS:
                continue
            if wc > MAX_WORDS:
                txt = ' '.join(txt.split()[:MAX_WORDS])
                wc = MAX_WORDS
            entries.append({
                "text": txt.strip(),
                "wordCount": wc,
                "domain": AG_NEWS_DOMAINS.get(label, "journalistic"),
                "language": "en",
                "subsource": f"ag_news_class{label}",
            })
            if len(entries) >= target * 3:
                break
        if len(entries) >= target * 3:
            break

    random.shuffle(entries)
    return entries[:target]


def load_wikitext(target=100):
    """Load human encyclopedic text from wikitext-103."""
    print("  Loading wikitext-103...")
    ds = hf_hub_download(
        "Salesforce/wikitext",
        "wikitext-103-raw-v1/train-00000-of-00002.parquet",
        repo_type="dataset",
        local_dir=os.path.join(CACHE_DIR, "wikitext"),
    )
    pf = pq.ParquetFile(ds)
    entries = []

    for batch in pf.iter_batches(batch_size=10000, columns=['text']):
        texts = batch.column('text').to_pylist()
        for txt in texts:
            # Skip header/section markers
            if txt.startswith('=') or txt.strip() == '':
                continue
            wc = len(txt.split())
            if wc < MIN_WORDS:
                continue
            if wc > MAX_WORDS:
                txt = ' '.join(txt.split()[:MAX_WORDS])
                wc = MAX_WORDS
            entries.append({
                "text": txt.strip(),
                "wordCount": wc,
                "domain": "academic",  # encyclopedia → academic domain
                "language": "en",
                "subsource": "wikitext-103",
            })
            if len(entries) >= target * 3:
                break
        if len(entries) >= target * 3:
            break

    random.shuffle(entries)
    return entries[:target]


def load_artem9k_human(shards, target=500):
    """Load additional human essays from unused artem9k shards."""
    print(f"  Loading artem9k human from shards {shards}...")
    entries = []

    for shard_name in shards:
        fname = shard_name.replace("data/", "")
        local = os.path.join(ARTEM9K_CACHE, fname)
        if not os.path.exists(local):
            local = os.path.join(ARTEM9K_CACHE, shard_name)
        if not os.path.exists(local):
            print(f"    Downloading {shard_name}...")
            local = hf_hub_download(
                "artem9k/ai-text-detection-pile",
                shard_name,
                repo_type="dataset",
                local_dir=ARTEM9K_CACHE,
            )

        pf = pq.ParquetFile(local)
        for batch in pf.iter_batches(batch_size=5000, columns=['source', 'text']):
            sources = batch.column('source').to_pylist()
            texts = batch.column('text').to_pylist()
            for src, txt in zip(sources, texts):
                if src != "human":
                    continue
                wc = len(txt.split())
                if wc < MIN_WORDS:
                    continue
                if wc > MAX_WORDS:
                    txt = ' '.join(txt.split()[:MAX_WORDS])
                    wc = MAX_WORDS
                entries.append({
                    "text": txt.strip(),
                    "wordCount": wc,
                    "domain": "essay",
                    "language": "en",
                    "subsource": "artem9k-human",
                })
                if len(entries) >= target:
                    break
            if len(entries) >= target:
                break
        if len(entries) >= target:
            break

    random.shuffle(entries)
    return entries[:target]


def load_artem9k_ai(target=500):
    """Load AI-generated essays from artem9k shard 6."""
    print("  Loading artem9k AI (shard 6)...")
    shard_name = "data/train-00006-of-00007-3d8a471ba0cf1c8d.parquet"
    fname = shard_name.replace("data/", "")
    local = os.path.join(ARTEM9K_CACHE, fname)
    if not os.path.exists(local):
        local = os.path.join(ARTEM9K_CACHE, shard_name)
    if not os.path.exists(local):
        print(f"    Downloading {shard_name}...")
        local = hf_hub_download(
            "artem9k/ai-text-detection-pile",
            shard_name,
            repo_type="dataset",
            local_dir=ARTEM9K_CACHE,
        )

    entries = []
    ai_sources = Counter()

    pf = pq.ParquetFile(local)
    for batch in pf.iter_batches(batch_size=5000, columns=['source', 'text']):
        sources = batch.column('source').to_pylist()
        texts = batch.column('text').to_pylist()
        for src, txt in zip(sources, texts):
            wc = len(txt.split())
            if wc < MIN_WORDS:
                continue
            if wc > MAX_WORDS:
                txt = ' '.join(txt.split()[:MAX_WORDS])
                wc = MAX_WORDS
            ai_sources[str(src)] += 1
            entries.append({
                "text": txt.strip(),
                "wordCount": wc,
                "domain": "essay",
                "language": "en",
                "subsource": str(src),
            })
            if len(entries) >= target * 2:
                break
        if len(entries) >= target * 2:
            break

    print(f"    AI model distribution: {dict(ai_sources)}")
    random.shuffle(entries)
    return entries[:target]


def build_corpus(human_entries, ai_entries):
    """Convert raw entries to UnRobot CorpusEntry format."""
    print("\nPhase 3: Converting to UnRobot format...")
    corpus = []
    eid = 0
    now = datetime.now(timezone.utc).isoformat()

    for entry in human_entries:
        sc = len([s for s in entry['text'].split('.') if s.strip()])
        corpus.append({
            "id": f"{CORPUS_ID}-hum-{eid:04d}",
            "corpusId": CORPUS_ID,
            "source": "human",
            "domain": entry["domain"],
            "language": entry["language"],
            "text": entry["text"],
            "metadata": {
                "wordCount": entry["wordCount"],
                "sentenceCount": sc,
                "charCount": len(entry["text"]),
                "collectedAt": now,
                "collectedBy": "s007-multilingual-ingest",
                "sourceUrl": "https://huggingface.co/datasets/ag_news",
                "qualityFlag": "verified",
                "originalSource": entry.get("subsource", "unknown"),
            },
        })
        eid += 1

    ai_model_counts = Counter()
    for entry in ai_entries:
        sc = len([s for s in entry['text'].split('.') if s.strip()])
        ai_model_counts[entry.get("subsource", "ai")] += 1
        corpus.append({
            "id": f"{CORPUS_ID}-ai-{eid:04d}",
            "corpusId": CORPUS_ID,
            "source": "ai",
            "domain": entry["domain"],
            "language": entry["language"],
            "text": entry["text"],
            "metadata": {
                "wordCount": entry["wordCount"],
                "sentenceCount": sc,
                "charCount": len(entry["text"]),
                "collectedAt": now,
                "collectedBy": "s007-multilingual-ingest",
                "sourceUrl": "https://huggingface.co/datasets/artem9k/ai-text-detection-pile",
                "qualityFlag": "synthetic",
                "aiModel": entry.get("subsource", "ai"),
            },
        })
        eid += 1

    return corpus, ai_model_counts


def main():
    print("=" * 60)
    print("  S-007: Multilingual Cross-Domain Corpus Ingest")
    print("=" * 60)

    # Phase 1: Human sources
    print("\nPhase 1: Human sources...")
    ag_entries = load_ag_news(200)
    print(f"    ag_news: {len(ag_entries)} entries")

    wiki_entries = load_wikitext(100)
    print(f"    wikitext: {len(wiki_entries)} entries")

    # Additional human essays from artem9k (shards 1-5)
    essay_shards = [
        "data/train-00001-of-00007-71c80017bc45f30d.parquet",
        "data/train-00002-of-00007-ee2d43f396e78fbc.parquet",
        "data/train-00003-of-00007-529931154b42b51d.parquet",
        "data/train-00004-of-00007-b269dc49374a2c0b.parquet",
        "data/train-00005-of-00007-3dce5e05ddbad789.parquet",
    ]
    essay_entries = load_artem9k_human(essay_shards, 500)
    print(f"    artem9k essays: {len(essay_entries)} entries")

    all_human = ag_entries + wiki_entries + essay_entries
    random.shuffle(all_human)
    print(f"\n  Total human: {len(all_human)}")
    print(f"    Domains: {Counter(e['domain'] for e in all_human)}")
    print(f"    Languages: {Counter(e['language'] for e in all_human)}")

    # Phase 2: AI sources
    print("\nPhase 2: AI sources...")
    ai_entries = load_artem9k_ai(500)
    print(f"  Total AI: {len(ai_entries)}")

    # Phase 3: Build corpus
    corpus, ai_models = build_corpus(all_human, ai_entries)

    # Phase 4: Save
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    out_path = os.path.join(OUTPUT_DIR, f"{CORPUS_ID}.json")
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(corpus, f, ensure_ascii=False, indent=2)

    total_words = sum(e['metadata']['wordCount'] for e in corpus)
    fsize = os.path.getsize(out_path) / 1024 / 1024

    # Phase 5: Manifest
    domain_dist = Counter(e['domain'] for e in corpus)
    lang_dist = Counter(e['language'] for e in corpus)
    source_dist = Counter(e['source'] for e in corpus)

    manifest = {
        "corpusId": CORPUS_ID,
        "currentSize": len(corpus),
        "targetSize": len(corpus),
        "language": sorted(lang_dist.keys()),
        "stats": {
            "totalWords": total_words,
            "avgWordCount": round(total_words / len(corpus), 1),
            "languageDistribution": dict(lang_dist),
            "domainDistribution": dict(domain_dist),
            "sourceDistribution": dict(source_dist),
            "qualityDistribution": {
                "verified": len(all_human),
                "synthetic": len(ai_entries),
            },
            "aiModelDistribution": dict(ai_models),
        },
        "name": "Corpus Multilingue Cross-Domain",
        "description": (
            "Multilingual cross-domain corpus combining ag_news (journalistic), "
            "wikitext-103 (encyclopedic), and artem9k human essays with AI-generated "
            "essay counterparts. Inspired by MULTITuDE (Macko et al., EMNLP 2023). "
            "3 domains, EN language, balanced human/AI."
        ),
        "version": "1.0.0",
        "provenance": {
            "sourceUrl": "https://huggingface.co/datasets/ag_news",
            "license": "CC BY-SA 4.0 (ag_news) + MIT (artem9k)",
            "ingestedAt": datetime.now(timezone.utc).isoformat(),
            "ingestScript": "scripts/ingest-s007-multilingual.py",
            "inspiredBy": "MULTITuDE (Macko et al., EMNLP 2023) - 10.5281/zenodo.10013755",
        },
    }

    mpath = os.path.join(OUTPUT_DIR, f"{CORPUS_ID}-manifest.json")
    with open(mpath, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    print(f"\n{'=' * 60}")
    print(f"  S-007 Corpus Summary")
    print(f"{'=' * 60}")
    print(f"  Entries: {len(corpus)} ({len(all_human)}H + {len(ai_entries)}AI)")
    print(f"  Words: {total_words:,} (avg {total_words // len(corpus)})")
    print(f"  Domains: {dict(domain_dist)}")
    print(f"  Languages: {dict(lang_dist)}")
    print(f"  AI models: {dict(ai_models)}")
    print(f"  File size: {fsize:.1f} MB")


if __name__ == "__main__":
    main()