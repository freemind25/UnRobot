#!/usr/bin/env python3
"""
Corpus Acquisition: HAL Open Archive API → V3 CorpusEntry format

Queries the HAL (hal.science) REST API for French academic documents.
Outputs V3 CorpusEntry[] JSON to /home/z/my-project/datasets/v3/

HAL API docs: https://api.archives-ouvertes.fr/docs/search

Usage:
  python fetch-hal.py --max 200
  python fetch-hal.py --query "intelligence artificielle" --max 100
"""

import json
import hashlib
import re
import sys
import os
import argparse
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import urlopen, Request
from urllib.parse import urlencode, quote

import requests

BASE_DIR = Path("/home/z/my-project")
DATASETS_DIR = BASE_DIR / "datasets" / "v3"

HAL_API_BASE = "https://api.archives-ouvertes.fr/search"


def clean_text(text: str) -> str:
    if not text:
        return ""
    text = text.strip()
    text = re.sub(r'\n{3,}', '\n\n', text)
    text = re.sub(r' {2,}', ' ', text)
    text = re.sub(r'\[.*?\]', '', text)
    text = re.sub(r'\s+', ' ', text).strip()
    return text


def count_words(text: str) -> int:
    return len(text.split())


def count_sentences(text: str) -> int:
    sentences = re.split(r'[.!?]+', text)
    return len([s for s in sentences if s.strip()])


def make_entry(entry_id, corpus_id, text, source_url, domain="academic",
               language="fr", quality_flag="estimated", collected_by="hal-fetcher"):
    text = clean_text(text)
    return {
        "id": entry_id,
        "corpusId": corpus_id,
        "source": "human",
        "domain": domain,
        "language": language,
        "llmModel": None,
        "humanizer": None,
        "text": text,
        "metadata": {
            "wordCount": count_words(text),
            "sentenceCount": count_sentences(text),
            "charCount": len(text),
            "collectedAt": datetime.now(timezone.utc).isoformat(),
            "collectedBy": collected_by,
            "sourceUrl": source_url,
            "qualityFlag": quality_flag,
        },
    }


def query_hal(query: str, rows: int = 100, start: int = 0,
              fq: list[str] | None = None) -> dict:
    """Query HAL API with Solr-style parameters."""
    params = {
        "q": query,
        "rows": rows,
        "start": start,
        "fl": "docid,halId_s,title_s,abstract_s,authFullName_s,keyword_s,language_s,submittedDate_s,uri_s",
        "wt": "json",
        "sort": "submittedDate_tdate desc",
    }
    if fq:
        params["fq"] = fq

    url = f"{HAL_API_BASE}?{urlencode(params)}"
    print(f"  Querying HAL: {url[:120]}...")
    
    try:
        resp = requests.get(url, timeout=30, headers={"User-Agent": "UnRobot-CorpusBuilder/1.0"})
        resp.raise_for_status()
        return resp.json()
    except Exception as e:
        print(f"  HAL API error: {e}")
        return {}


def extract_text_from_hal(doc: dict) -> str | None:
    """Extract usable text from a HAL document."""
    parts = []
    
    title = doc.get("title_s", [])
    if isinstance(title, list):
        title = title[0] if title else None
    if title:
        parts.append(title)
    
    abstract = doc.get("abstract_s", [])
    if isinstance(abstract, list):
        # Get French abstract if available
        fr_abstract = None
        for a in abstract:
            if a and any(c in a for c in "àâäéèêëïîôùûüç"):
                fr_abstract = a
                break
        abstract = fr_abstract or (abstract[0] if abstract else None)
    
    if abstract and len(abstract) > 100:
        parts.append(abstract)
    
    keywords = doc.get("keyword_s", [])
    if keywords:
        if isinstance(keywords, list):
            kw_text = ", ".join(keywords[:10])
        else:
            kw_text = str(keywords)
        if kw_text:
            parts.append(f"Mots-clés : {kw_text}")
    
    combined = "\n\n".join(parts)
    return combined if len(combined) > 200 else None


def fetch_hal_corpus(max_entries: int = 200) -> list[dict]:
    """Fetch French academic documents from HAL."""
    entries = []
    seen_ids = set()
    counter = 0
    
    # Diverse academic domain queries in French
    queries = [
        'language_s:"fr" AND (abstract_s:"intelligence artificielle" OR abstract_s:"apprentissage automatique")',
        'language_s:"fr" AND (abstract_s:"analyse de données" OR abstract_s:"statistique")',
        'language_s:"fr" AND (abstract_s:"physique" OR abstract_s:"chimie")',
        'language_s:"fr" AND (abstract_s:"biologie" OR abstract_s:"médecine")',
        'language_s:"fr" AND (abstract_s:"sciences humaines" OR abstract_s:"sociologie")',
        'language_s:"fr" AND (abstract_s:"informatique" OR abstract_s:"algorithmique")',
        'language_s:"fr" AND (abstract_s:"mathématiques" OR abstract_s:"optimisation")',
        'language_s:"fr" AND (abstract_s:"neuroscience" OR abstract_s:"cognition")',
        'language_s:"fr" AND (abstract_s:"environnement" OR abstract_s:"climat")',
        'language_s:"fr" AND (abstract_s:"économie" OR abstract_s:"finance")',
    ]
    
    print("[HAL] Starting acquisition from HAL Open Archive...")
    
    for qi, query in enumerate(queries):
        if counter >= max_entries:
            break
        
        print(f"\n  Query {qi+1}/{len(queries)}: {query[:80]}...")
        
        for start in range(0, 300, 100):
            if counter >= max_entries:
                break
            
            result = query_hal(query, rows=100, start=start)
            docs = result.get("response", {}).get("docs", [])
            
            if not docs:
                break
            
            for doc in docs:
                if counter >= max_entries:
                    break
                
                docid = doc.get("docid", "")
                hal_id = doc.get("halId_s", "")
                
                if docid in seen_ids:
                    continue
                seen_ids.add(docid)
                
                text = extract_text_from_hal(doc)
                if not text:
                    continue
                
                uri = doc.get("uri_s", f"https://hal.science/{hal_id}")
                
                entry_id = f"acad-fr-hal-{counter:04d}"
                entries.append(make_entry(
                    entry_id=entry_id,
                    corpus_id="S-001",
                    text=text,
                    source_url=uri,
                    quality_flag="verified",
                    collected_by="hal-api-fetcher",
                ))
                counter += 1
            
            time.sleep(0.5)  # Rate limit
    
    print(f"\n[HAL] Collected {len(entries)} academic entries from HAL")
    return entries


def compute_manifest(entries: list[dict]) -> dict:
    total_words = sum(e["metadata"]["wordCount"] for e in entries)
    word_counts = [e["metadata"]["wordCount"] for e in entries] if entries else [0]
    source_dist = {}
    domain_dist = {}
    lang_dist = {}
    for e in entries:
        source_dist[e["source"]] = source_dist.get(e["source"], 0) + 1
        domain_dist[e["domain"]] = domain_dist.get(e["domain"], 0) + 1
        lang_dist[e["language"]] = lang_dist.get(e["language"], 0) + 1
    sorted_json = json.dumps(sorted(entries, key=lambda x: x["id"]), ensure_ascii=False)
    return {
        "corpusId": "S-001",
        "name": "Corpus Académique (HAL)",
        "description": "Documents académiques français collectés via l'API HAL Open Archive",
        "version": "1.0.0",
        "language": list(lang_dist.keys()),
        "targetSize": 500,
        "currentSize": len(entries),
        "checksum": hashlib.sha256(sorted_json.encode()).hexdigest(),
        "stats": {
            "totalWords": total_words,
            "avgWordCount": total_words / len(entries) if entries else 0,
            "minWordCount": min(word_counts) if word_counts else 0,
            "maxWordCount": max(word_counts) if word_counts else 0,
            "avgSentenceCount": sum(e["metadata"]["sentenceCount"] for e in entries) / len(entries) if entries else 0,
            "sourceDistribution": source_dist,
            "domainDistribution": domain_dist,
            "languageDistribution": lang_dist,
        },
        "lastUpdated": datetime.now(timezone.utc).isoformat(),
    }


def main():
    parser = argparse.ArgumentParser(description="Fetch academic corpus from HAL")
    parser.add_argument("--max", type=int, default=200, help="Max entries to fetch")
    parser.add_argument("--query", type=str, default=None, help="Custom HAL query")
    args = parser.parse_args()

    print(f"{'='*60}")
    print("HAL Open Archive Corpus Acquisition")
    print(f"{'='*60}")

    if args.query:
        entries = []
        seen_ids = set()
        counter = 0
        for start in range(0, args.max * 2, 100):
            if counter >= args.max:
                break
            result = query_hal(args.query, rows=100, start=start)
            docs = result.get("response", {}).get("docs", [])
            if not docs:
                break
            for doc in docs:
                if counter >= args.max:
                    break
                docid = doc.get("docid", "")
                if docid in seen_ids:
                    continue
                seen_ids.add(docid)
                text = extract_text_from_hal(doc)
                if not text:
                    continue
                uri = doc.get("uri_s", "")
                entries.append(make_entry(
                    entry_id=f"acad-fr-hal-{counter:04d}",
                    corpus_id="S-001",
                    text=text,
                    source_url=uri,
                    quality_flag="verified",
                    collected_by="hal-api-fetcher",
                ))
                counter += 1
            time.sleep(0.5)
    else:
        entries = fetch_hal_corpus(max_entries=args.max)

    if entries:
        DATASETS_DIR.mkdir(parents=True, exist_ok=True)
        entries_path = DATASETS_DIR / "S-001-hal.json"
        with open(entries_path, "w", encoding="utf-8") as f:
            json.dump(entries, f, ensure_ascii=False, indent=2)
        print(f"Saved {len(entries)} entries to {entries_path}")

        manifest = compute_manifest(entries)
        manifest_path = DATASETS_DIR / "S-001-hal-manifest.json"
        with open(manifest_path, "w", encoding="utf-8") as f:
            json.dump(manifest, f, ensure_ascii=False, indent=2)
        print(f"Saved manifest to {manifest_path}")
    else:
        print("No entries collected.")

    print(f"\n{'='*60}")
    print("Done!")


if __name__ == "__main__":
    main()