#!/usr/bin/env python3
"""
Corpus Acquisition: HuggingFace Datasets → V3 CorpusEntry format (v2)

Uses confirmed-working datasets:
  - gustavecortal/diverse_french_news → S-002 (journalistic, with URLs and domains)
  - Kant1/French_Wikipedia_articles → S-001 (academic filter) + S-003 (technical filter)

Usage:
  python fetch-huggingface.py --corpus S-002 --max 300
  python fetch-huggingface.py --all --max 200
"""

import json
import hashlib
import re
import sys
import argparse
from datetime import datetime, timezone
from pathlib import Path

from datasets import load_dataset

BASE_DIR = Path("/home/z/my-project")
DATASETS_DIR = BASE_DIR / "datasets" / "v3"


def clean_text(text: str) -> str:
    if not text:
        return ""
    text = text.strip()
    text = re.sub(r'\n{3,}', '\n\n', text)
    text = re.sub(r' {2,}', ' ', text)
    text = re.sub(r'\[.*?\]', '', text)
    # Remove markdown/wiki markup
    text = re.sub(r'={2,}[^=]+={2,}', '', text)
    text = re.sub(r'[\[\]]', '', text)
    text = re.sub(r'\s+', ' ', text).strip()
    return text


def count_words(text: str) -> int:
    return len(text.split())


def count_sentences(text: str) -> int:
    return len([s for s in re.split(r'[.!?]+', text) if s.strip()])


def make_entry(entry_id, corpus_id, source, domain, language, text,
               source_url=None, llm_model=None, humanizer=None,
               quality_flag="estimated", collected_by="huggingface-fetcher"):
    text = clean_text(text)
    return {
        "id": entry_id,
        "corpusId": corpus_id,
        "source": source,
        "domain": domain,
        "language": language,
        "llmModel": llm_model,
        "humanizer": humanizer,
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


# ─────────────────────────────────────────────
#  S-001: Academic — Wikipedia FR filtered
# ─────────────────────────────────────────────

ACADEMIC_KEYWORDS = [
    "recherche", "universit", "théorie", "analyse", "méthode",
    "scientifique", "hypothèse", "expérimental", "données",
    "étude", "résultat", "conclusion", "laboratoire",
    "démonstration", "preuve", "modèle", "phénomène",
    "physique", "chimie", "biologie", "mathématique", "informatique",
    "sociologie", "psychologie", "philosophie", "économie",
    "neuroscience", "génie", "algorithm", "statistique", "probabilit",
    "épistémologie", "herméneutique", "ontologie", "phénoménologie",
    "discipline", "chercheur", "publication", "revue", "article",
]


def fetch_academic_wiki(max_entries: int = 200) -> list[dict]:
    """Fetch academic-leaning French Wikipedia articles via Kant1 dataset.
    
    The Kant1 dataset has sentence-level entries. We group consecutive
    entries into article-like chunks by detecting topic boundaries.
    """
    entries = []
    seen_hashes = set()
    counter = 0

    print("[S-001] Fetching French Wikipedia academic content (streaming)...")

    try:
        ds = load_dataset("Kant1/French_Wikipedia_articles", split="train", streaming=True)

        # Accumulate text into chunks
        buffer = []
        buffer_title = ""
        chunk_counter = 0
        min_chunk_words = 150
        max_chunk_words = 2500

        for item in ds:
            text = item.get("text", "").strip()
            if not text or len(text) < 30:
                continue

            # Detect if this looks like a title/heading (short, capitalized start)
            is_title = (
                len(text) < 80
                and text[0].isupper()
                and not text.endswith('.')
            )

            if is_title and buffer:
                # Flush current buffer
                combined = " ".join(buffer)
                wc = count_words(combined)
                if wc >= min_chunk_words:
                    text_lower = combined.lower()
                    kw_hits = sum(1 for kw in ACADEMIC_KEYWORDS if kw in text_lower)
                    if kw_hits >= 5:
                        ch = hashlib.md5(combined[:500].encode()).hexdigest()
                        if ch not in seen_hashes:
                            seen_hashes.add(ch)
                            title = buffer_title or buffer[0][:60] if buffer else f"article-{chunk_counter}"
                            entries.append(make_entry(
                                entry_id=f"acad-fr-wiki-{counter:04d}",
                                corpus_id="S-001",
                                source="human",
                                domain="academic",
                                language="fr",
                                text=combined,
                                source_url=f"https://fr.wikipedia.org/wiki/{title.replace(' ', '_')[:80]}",
                                quality_flag="estimated",
                                collected_by="huggingface-wikipedia",
                            ))
                            counter += 1
                            if counter % 25 == 0:
                                print(f"  [S-001] {counter}/{max_entries} entries")
                            if counter >= max_entries:
                                break
                buffer = []
                buffer_title = ""

            if is_title:
                buffer_title = text
            else:
                buffer.append(text)

                # Flush if buffer is getting too long
                if count_words(" ".join(buffer)) > max_chunk_words:
                    combined = " ".join(buffer)
                    wc = count_words(combined)
                    if wc >= min_chunk_words:
                        text_lower = combined.lower()
                        kw_hits = sum(1 for kw in ACADEMIC_KEYWORDS if kw in text_lower)
                        if kw_hits >= 5:
                            ch = hashlib.md5(combined[:500].encode()).hexdigest()
                            if ch not in seen_hashes:
                                seen_hashes.add(ch)
                                title = buffer_title or buffer[0][:60] if buffer else f"article-{chunk_counter}"
                                entries.append(make_entry(
                                    entry_id=f"acad-fr-wiki-{counter:04d}",
                                    corpus_id="S-001",
                                    source="human",
                                    domain="academic",
                                    language="fr",
                                    text=combined,
                                    source_url=f"https://fr.wikipedia.org/wiki/{title.replace(' ', '_')[:80]}",
                                    quality_flag="estimated",
                                    collected_by="huggingface-wikipedia",
                                ))
                                counter += 1
                                if counter % 25 == 0:
                                    print(f"  [S-001] {counter}/{max_entries} entries")
                                if counter >= max_entries:
                                    break
                    buffer = []

            chunk_counter += 1
            if chunk_counter % 50000 == 0:
                print(f"  [S-001] Processed {chunk_counter} raw entries, collected {counter}...")

    except Exception as e:
        print(f"  [S-001] Error: {e}")

    print(f"[S-001] Collected {len(entries)} academic entries")
    return entries


# ─────────────────────────────────────────────
#  S-002: Journalistic — diverse_french_news
# ─────────────────────────────────────────────

def fetch_journalistic_news(max_entries: int = 300) -> list[dict]:
    """Fetch French news articles from gustavecortal/diverse_french_news."""
    entries = []
    seen_hashes = set()
    counter = 0

    print("[S-002] Fetching from gustavecortal/diverse_french_news...")

    try:
        ds = load_dataset("gustavecortal/diverse_french_news", split="train", streaming=True)

        for item in ds:
            if counter >= max_entries:
                break

            text = item.get("text", "")
            title = item.get("title", "")
            description = item.get("description", "")
            url = item.get("url", "")
            domain = item.get("domain", "")

            # Combine title + description + text for richer content
            combined_parts = []
            if title:
                combined_parts.append(title)
            if description:
                combined_parts.append(description)
            if text:
                combined_parts.append(text)
            combined = "\n\n".join(combined_parts)

            if len(combined) < 300:
                continue

            ch = hashlib.md5(combined[:500].encode()).hexdigest()
            if ch in seen_hashes:
                continue
            seen_hashes.add(ch)

            entries.append(make_entry(
                entry_id=f"jour-fr-news-{counter:04d}",
                corpus_id="S-002",
                source="human",
                domain="journalistic",
                language="fr",
                text=combined,
                source_url=url or None,
                quality_flag="estimated",
                collected_by=f"huggingface-diverse-french-news({domain})",
            ))
            counter += 1
            if counter % 50 == 0:
                print(f"  [S-002] {counter}/{max_entries} entries")

    except Exception as e:
        print(f"  [S-002] Error: {e}")

    print(f"[S-002] Collected {len(entries)} journalistic entries")
    return entries


# ─────────────────────────────────────────────
#  S-003: Technical — Wikipedia FR filtered
# ─────────────────────────────────────────────

TECHNICAL_KEYWORDS = [
    "programmation", "logiciel", "algorithm", "données", "base de données",
    "serveur", "réseau", "protocole", "sécurité", "cryptographie",
    "framework", "bibliothèque", "interface", "compilateur",
    "système d'exploitation", "linux", "python", "javascript",
    "html", "css", "conteneur", "docker", "machine virtuelle",
    "ingénierie", "architecture", "infrastructure", "déploiement",
    "configuration", "optimisation", "performance", "processeur",
    "mémoire", "stockage", "fichier", "compression",
    "xml", "json", "requête", "sql", "graphe",
    "fonction", "variable", "classe", "objet", "méthode", "module",
    "git", "version", "débogage", "test", "exception",
    "encode", "décod", "binaire", "octet", "registre",
    "assembleur", "noyau", "processus", "thread", "concurrence",
]


def fetch_technical_wiki(max_entries: int = 150) -> list[dict]:
    """Fetch technical-leaning French Wikipedia articles."""
    entries = []
    seen_hashes = set()
    counter = 0

    print("[S-003] Fetching French Wikipedia technical content (streaming)...")

    try:
        ds = load_dataset("Kant1/French_Wikipedia_articles", split="train", streaming=True)

        buffer = []
        buffer_title = ""
        chunk_counter = 0
        min_chunk_words = 100
        max_chunk_words = 2500

        for item in ds:
            text = item.get("text", "").strip()
            if not text or len(text) < 30:
                continue

            is_title = (
                len(text) < 80
                and text[0].isupper()
                and not text.endswith('.')
            )

            if is_title and buffer:
                combined = " ".join(buffer)
                wc = count_words(combined)
                if wc >= min_chunk_words:
                    text_lower = combined.lower()
                    kw_hits = sum(1 for kw in TECHNICAL_KEYWORDS if kw in text_lower)
                    if kw_hits >= 5:
                        ch = hashlib.md5(combined[:500].encode()).hexdigest()
                        if ch not in seen_hashes:
                            seen_hashes.add(ch)
                            title = buffer_title or buffer[0][:60] if buffer else f"tech-{chunk_counter}"
                            entries.append(make_entry(
                                entry_id=f"tech-fr-wiki-{counter:04d}",
                                corpus_id="S-003",
                                source="human",
                                domain="technical",
                                language="fr",
                                text=combined,
                                source_url=f"https://fr.wikipedia.org/wiki/{title.replace(' ', '_')[:80]}",
                                quality_flag="estimated",
                                collected_by="huggingface-wikipedia-technical",
                            ))
                            counter += 1
                            if counter % 25 == 0:
                                print(f"  [S-003] {counter}/{max_entries} entries")
                            if counter >= max_entries:
                                break
                buffer = []
                buffer_title = ""

            if is_title:
                buffer_title = text
            else:
                buffer.append(text)
                if count_words(" ".join(buffer)) > max_chunk_words:
                    combined = " ".join(buffer)
                    wc = count_words(combined)
                    if wc >= min_chunk_words:
                        text_lower = combined.lower()
                        kw_hits = sum(1 for kw in TECHNICAL_KEYWORDS if kw in text_lower)
                        if kw_hits >= 5:
                            ch = hashlib.md5(combined[:500].encode()).hexdigest()
                            if ch not in seen_hashes:
                                seen_hashes.add(ch)
                                title = buffer_title or buffer[0][:60] if buffer else f"tech-{chunk_counter}"
                                entries.append(make_entry(
                                    entry_id=f"tech-fr-wiki-{counter:04d}",
                                    corpus_id="S-003",
                                    source="human",
                                    domain="technical",
                                    language="fr",
                                    text=combined,
                                    source_url=f"https://fr.wikipedia.org/wiki/{title.replace(' ', '_')[:80]}",
                                    quality_flag="estimated",
                                    collected_by="huggingface-wikipedia-technical",
                                ))
                                counter += 1
                                if counter % 25 == 0:
                                    print(f"  [S-003] {counter}/{max_entries} entries")
                                if counter >= max_entries:
                                    break
                    buffer = []

            chunk_counter += 1
            if chunk_counter % 50000 == 0:
                print(f"  [S-003] Processed {chunk_counter} raw entries, collected {counter}...")

    except Exception as e:
        print(f"  [S-003] Error: {e}")

    print(f"[S-003] Collected {len(entries)} technical entries")
    return entries


# ─────────────────────────────────────────────
#  Manifest + Save
# ─────────────────────────────────────────────

def compute_manifest(corpus_id, entries, name, description):
    total_words = sum(e["metadata"]["wordCount"] for e in entries)
    wc = [e["metadata"]["wordCount"] for e in entries] if entries else [0]
    src_d, dom_d, lang_d = {}, {}, {}
    for e in entries:
        src_d[e["source"]] = src_d.get(e["source"], 0) + 1
        dom_d[e["domain"]] = dom_d.get(e["domain"], 0) + 1
        lang_d[e["language"]] = lang_d.get(e["language"], 0) + 1
    sj = json.dumps(sorted(entries, key=lambda x: x["id"]), ensure_ascii=False)
    targets = {"S-001": 500, "S-002": 500, "S-003": 300, "S-004": 1000, "S-005": 300}
    return {
        "corpusId": corpus_id, "name": name, "description": description,
        "version": "1.0.0", "language": list(lang_d.keys()),
        "targetSize": targets[corpus_id], "currentSize": len(entries),
        "checksum": hashlib.sha256(sj.encode()).hexdigest(),
        "stats": {
            "totalWords": total_words,
            "avgWordCount": total_words / len(entries) if entries else 0,
            "minWordCount": min(wc), "maxWordCount": max(wc),
            "avgSentenceCount": sum(e["metadata"]["sentenceCount"] for e in entries) / len(entries) if entries else 0,
            "sourceDistribution": src_d, "domainDistribution": dom_d,
            "languageDistribution": lang_d,
        },
        "lastUpdated": datetime.now(timezone.utc).isoformat(),
    }


def save_corpus(corpus_id, entries, name, description, suffix="hf"):
    DATASETS_DIR.mkdir(parents=True, exist_ok=True)
    ep = DATASETS_DIR / f"{corpus_id}-{suffix}.json"
    with open(ep, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False, indent=2)
    print(f"  Saved {len(entries)} entries → {ep.name}")

    m = compute_manifest(corpus_id, entries, name, description)
    mp = DATASETS_DIR / f"{corpus_id}-{suffix}-manifest.json"
    with open(mp, "w", encoding="utf-8") as f:
        json.dump(m, f, ensure_ascii=False, indent=2)
    print(f"  Saved manifest → {mp.name}")


# ─────────────────────────────────────────────
#  Main
# ─────────────────────────────────────────────

CORPUS_META = {
    "S-001": ("Corpus Académique (HuggingFace)", "Articles académiques français filtrés depuis Wikipedia FR via HuggingFace"),
    "S-002": ("Corpus Journalistique (HuggingFace)", "Articles de presse français via gustavecortal/diverse_french_news"),
    "S-003": ("Corpus Technique (HuggingFace)", "Textes techniques français filtrés depuis Wikipedia FR via HuggingFace"),
}

FETCHERS = {
    "S-001": fetch_academic_wiki,
    "S-002": fetch_journalistic_news,
    "S-003": fetch_technical_wiki,
}


def main():
    parser = argparse.ArgumentParser(description="Fetch corpus data from HuggingFace")
    parser.add_argument("--corpus", choices=["S-001", "S-002", "S-003"])
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--max", type=int, default=200, help="Max entries per corpus")
    args = parser.parse_args()

    corpora = ["S-001", "S-002", "S-003"] if args.all else ([args.corpus] if args.corpus else [])
    if not corpora:
        parser.print_help()
        sys.exit(1)

    for cid in corpora:
        name, desc = CORPUS_META[cid]
        print(f"\n{'='*60}\nFetching {cid}: {name}\n{'='*60}")
        entries = FETCHERS[cid](max_entries=args.max)
        if entries:
            save_corpus(cid, entries, name, desc)

    print(f"\n{'='*60}\nDone!")


if __name__ == "__main__":
    main()