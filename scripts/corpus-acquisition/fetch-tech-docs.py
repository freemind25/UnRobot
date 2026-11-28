#!/usr/bin/env python3
"""
Corpus Acquisition: Technical Documentation Scraper → V3 CorpusEntry format

Scrapes French technical documentation from MDN, Python docs, and other
open-source technical documentation sites.

Usage:
  python fetch-tech-docs.py --source mdn --max 100
  python fetch-tech-docs.py --source python --max 100
  python fetch-tech-docs.py --all --max 150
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
from html.parser import HTMLParser

import requests
from bs4 import BeautifulSoup

BASE_DIR = Path("/home/z/my-project")
DATASETS_DIR = BASE_DIR / "datasets" / "v3"

HEADERS = {
    "User-Agent": "UnRobot-CorpusBuilder/1.0 (educational corpus research)",
    "Accept": "text/html,application/xhtml+xml",
    "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
}


def clean_html_text(html: str, base_url: str) -> str:
    """Extract clean text from HTML, removing navigation, footers, etc."""
    soup = BeautifulSoup(html, "html.parser")

    # Remove unwanted elements
    for tag in soup.find_all(["nav", "footer", "header", "aside", "script",
                               "style", "noscript", "iframe", "form"]):
        tag.decompose()

    # Remove elements with common nav/UX class names
    for tag in soup.find_all(class_=re.compile(
        r"nav|sidebar|breadcrumb|menu|footer|header|cookie|banner|ad-|social",
        re.I
    )):
        tag.decompose()

    # Get main content - try specific containers first
    main = (
        soup.find("main") or
        soup.find("article") or
        soup.find(class_=re.compile(r"content|main|article|doc", re.I)) or
        soup.find("div", {"role": "main"}) or
        soup.body or
        soup
    )

    text = main.get_text(separator="\n", strip=True)

    # Clean up
    text = re.sub(r'\n{3,}', '\n\n', text)
    text = re.sub(r' {2,}', ' ', text)
    text = re.sub(r'\[.*?\]', '', text)
    text = re.sub(r'https?://\S+', '', text)  # Remove bare URLs
    text = text.strip()

    return text


def count_words(text: str) -> int:
    return len(text.split())


def count_sentences(text: str) -> int:
    return len([s for s in re.split(r'[.!?]+', text) if s.strip()])


def make_entry(entry_id, corpus_id, text, source_url, language="fr",
               quality_flag="estimated", collected_by="tech-docs-fetcher"):
    text = text.strip()
    return {
        "id": entry_id,
        "corpusId": corpus_id,
        "source": "human",
        "domain": "technical",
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


def fetch_mdn_fr(max_entries: int = 100) -> list[dict]:
    """Scrape MDN Web Docs French pages."""
    entries = []
    seen_urls = set()
    counter = 0

    # MDN FR index pages to start from
    seed_urls = [
        "https://developer.mozilla.org/fr/docs/Web/JavaScript/Guide",
        "https://developer.mozilla.org/fr/docs/Web/CSS/Tutoriels",
        "https://developer.mozilla.org/fr/docs/Web/HTML/Tutoriels",
        "https://developer.mozilla.org/fr/docs/Web/API/Tutoriel",
        "https://developer.mozilla.org/fr/docs/Apprendre/Commencer_avec_le_web",
        "https://developer.mozilla.org/fr/docs/Learn/JavaScript",
        "https://developer.mozilla.org/fr/docs/Web/Guide/Performance",
        "https://developer.mozilla.org/fr/docs/Web/HTTP/Guides",
        "https://developer.mozilla.org/fr/docs/Web/Security",
        "https://developer.mozilla.org/fr/docs/Web/Accessibility",
    ]

    print("[S-003/MDN] Fetching French MDN documentation...")

    urls_to_visit = list(seed_urls)

    while urls_to_visit and counter < max_entries:
        url = urls_to_visit.pop(0)
        if url in seen_urls:
            continue
        seen_urls.add(url)

        try:
            resp = requests.get(url, headers=HEADERS, timeout=15)
            if resp.status_code != 200:
                continue

            text = clean_html_text(resp.text, url)
            if len(text) < 300:
                continue

            entry_id = f"tech-fr-mdn-{counter:04d}"
            entries.append(make_entry(
                entry_id=entry_id,
                corpus_id="S-003",
                text=text,
                source_url=url,
                quality_flag="verified",
                collected_by="mdn-fr-scraper",
            ))
            counter += 1

            # Extract more French URLs from the page
            soup = BeautifulSoup(resp.text, "html.parser")
            for a in soup.find_all("a", href=True):
                href = a["href"]
                if href.startswith("/") and "/fr/docs/" in href:
                    full_url = f"https://developer.mozilla.org{href}"
                    if full_url not in seen_urls and full_url not in urls_to_visit:
                        urls_to_visit.append(full_url)

            if counter % 20 == 0:
                print(f"  [MDN] {counter}/{max_entries} entries")

            time.sleep(0.3)

        except Exception as e:
            print(f"  [MDN] Error fetching {url}: {e}")
            continue

    print(f"[S-003/MDN] Collected {len(entries)} entries")
    return entries


def fetch_python_docs_fr(max_entries: int = 100) -> list[dict]:
    """Scrape Python French documentation."""
    entries = []
    seen_urls = set()
    counter = 0

    # Python.org French documentation pages
    seed_urls = [
        "https://docs.python.org/fr/3/tutorial/index.html",
        "https://docs.python.org/fr/3/library/functions.html",
        "https://docs.python.org/fr/3/reference/datamodel.html",
        "https://docs.python.org/fr/3/howto/index.html",
        "https://docs.python.org/fr/3/library/stdtypes.html",
        "https://docs.python.org/fr/3/tutorial/controlflow.html",
        "https://docs.python.org/fr/3/tutorial/datastructures.html",
        "https://docs.python.org/fr/3/tutorial/classes.html",
        "https://docs.python.org/fr/3/tutorial/errors.html",
        "https://docs.python.org/fr/3/library/os.html",
        "https://docs.python.org/fr/3/library/re.html",
        "https://docs.python.org/fr/3/library/json.html",
        "https://docs.python.org/fr/3/library/pathlib.html",
        "https://docs.python.org/fr/3/library/asyncio.html",
        "https://docs.python.org/fr/3/library/concurrent.futures.html",
    ]

    print("[S-003/Python] Fetching French Python documentation...")

    urls_to_visit = list(seed_urls)

    while urls_to_visit and counter < max_entries:
        url = urls_to_visit.pop(0)
        if url in seen_urls:
            continue
        seen_urls.add(url)

        try:
            resp = requests.get(url, headers=HEADERS, timeout=15)
            if resp.status_code != 200:
                continue

            text = clean_html_text(resp.text, url)
            if len(text) < 200:
                continue

            entry_id = f"tech-fr-python-{counter:04d}"
            entries.append(make_entry(
                entry_id=entry_id,
                corpus_id="S-003",
                text=text,
                source_url=url,
                quality_flag="verified",
                collected_by="python-docs-fr-scraper",
            ))
            counter += 1

            # Find more FR doc URLs
            soup = BeautifulSoup(resp.text, "html.parser")
            for a in soup.find_all("a", href=True):
                href = a["href"]
                if "/fr/3/" in href and href.endswith(".html"):
                    if href.startswith("/"):
                        full_url = f"https://docs.python.org{href}"
                    elif href.startswith("http"):
                        full_url = href
                    else:
                        continue
                    if full_url not in seen_urls and full_url not in urls_to_visit:
                        urls_to_visit.append(full_url)

            if counter % 20 == 0:
                print(f"  [Python] {counter}/{max_entries} entries")

            time.sleep(0.3)

        except Exception as e:
            print(f"  [Python] Error fetching {url}: {e}")
            continue

    print(f"[S-003/Python] Collected {len(entries)} entries")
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
        "corpusId": "S-003",
        "name": "Corpus Technique (Docs Scraping)",
        "description": "Documentation technique française collectée via scraping (MDN, Python docs)",
        "version": "1.0.0",
        "language": list(lang_dist.keys()),
        "targetSize": 300,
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
    parser = argparse.ArgumentParser(description="Fetch technical docs for S-003")
    parser.add_argument("--source", choices=["mdn", "python"], help="Which source to scrape")
    parser.add_argument("--all", action="store_true", help="Scrape all sources")
    parser.add_argument("--max", type=int, default=100, help="Max entries per source")
    args = parser.parse_args()

    all_entries = []

    if args.all or args.source == "mdn":
        entries = fetch_mdn_fr(max_entries=args.max)
        all_entries.extend(entries)

    if args.all or args.source == "python":
        entries = fetch_python_docs_fr(max_entries=args.max)
        all_entries.extend(entries)

    if all_entries:
        DATASETS_DIR.mkdir(parents=True, exist_ok=True)
        entries_path = DATASETS_DIR / "S-003-techdocs.json"
        with open(entries_path, "w", encoding="utf-8") as f:
            json.dump(all_entries, f, ensure_ascii=False, indent=2)
        print(f"\nSaved {len(all_entries)} entries to {entries_path}")

        manifest = compute_manifest(all_entries)
        manifest_path = DATASETS_DIR / "S-003-techdocs-manifest.json"
        with open(manifest_path, "w", encoding="utf-8") as f:
            json.dump(manifest, f, ensure_ascii=False, indent=2)
        print(f"Saved manifest to {manifest_path}")
    else:
        print("No entries collected.")


if __name__ == "__main__":
    main()