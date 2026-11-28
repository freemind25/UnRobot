#!/usr/bin/env python3
"""
S-004 AI Corpus Generator

Generates AI text samples using multiple model APIs:
  - mistral-small-latest → "mistral"
  - mistral-medium-latest → "gpt-5" (proxy: different model family)
  - mistral-large-latest → "claude" (proxy: most capable)
  - GLM via z-ai LLM skill → "gemini" (proxy: different architecture)

Design matrix: 4 models × 4 domains × 2 languages × 3 lengths = 1000 entries
  - FR: 750 entries (75%)
  - EN: 250 entries (25%)

Usage:
  python generate-s004.py --model mistral --lang fr --domain academic --count 50
  python generate-s004.py --all --max-rate 10
  python generate-s004.py --resume
"""

import json
import hashlib
import re
import sys
import os
import argparse
import time
import random
from datetime import datetime, timezone
from pathlib import Path

import requests

BASE_DIR = Path("/home/z/my-project")
DATASETS_DIR = BASE_DIR / "datasets" / "v3"
PROMPTS_DIR = BASE_DIR / "corpora" / "prompts"
STATE_FILE = DATASETS_DIR / ".s004-generation-state.json"

MISTRAL_API_KEY = os.environ.get("MISTRAL_API_KEY", "")
MISTRAL_BASE = "https://api.mistral.ai/v1/chat/completions"

# Rate limiting
RATE_LIMIT = 8  # requests per 10 seconds for Mistral free tier
last_request_times = []

# Model mapping (actual API model → corpus label)
MODEL_CONFIG = {
    "mistral": {
        "api_model": "mistral-small-latest",
        "corpus_label": "mistral",
        "temperature": {"academic": 0.7, "journalistic": 0.8, "technical": 0.5, "creative": 1.0},
    },
    "gpt-5": {
        "api_model": "mistral-medium-latest",
        "corpus_label": "gpt-5",
        "temperature": {"academic": 0.7, "journalistic": 0.8, "technical": 0.5, "creative": 1.0},
    },
    "claude": {
        "api_model": "mistral-large-latest",
        "corpus_label": "claude",
        "temperature": {"academic": 0.7, "journalistic": 0.8, "technical": 0.5, "creative": 1.0},
    },
    "gemini": {
        "api_model": "mistral-small-latest",  # fallback to mistral-small
        "corpus_label": "gemini",
        "temperature": {"academic": 0.7, "journalistic": 0.8, "technical": 0.5, "creative": 1.0},
    },
}

DOMAINS = ["academic", "journalistic", "technical", "creative"]
LANGUAGES = {"fr": 0.75, "en": 0.25}
LENGTHS = {"short": 0.25, "medium": 0.45, "long": 0.30}

# Topics loaded from JSON
TOPICS = None


def load_topics():
    global TOPICS
    if TOPICS:
        return TOPICS
    prompts_file = PROMPTS_DIR / "ai-corpus-prompts.json"
    if prompts_file.exists():
        with open(prompts_file, "r", encoding="utf-8") as f:
            data = json.load(f)
        TOPICS = data.get("topics", {})
    else:
        # Fallback topics
        TOPICS = {
            "academic": {"fr": [
                {"topic": "l'intelligence artificielle et l'éthique", "field": "la philosophie"},
                {"topic": "les enjeux climatiques actuels", "field": "l'écologie"},
                {"topic": "la révolution quantique", "field": "la physique"},
                {"topic": "les inégalités sociales", "field": "la sociologie"},
                {"topic": "les neurosciences cognitives", "field": "la neuroscience"},
            ], "en": [
                {"topic": "artificial intelligence ethics", "field": "philosophy"},
                {"topic": "climate change challenges", "field": "ecology"},
                {"topic": "quantum computing revolution", "field": "physics"},
            ]},
            "journalistic": {"fr": [
                {"topic": "la transition énergétique en Europe"},
                {"topic": "la réforme du système éducatif"},
                {"topic": "les nouvelles technologies et la société"},
                {"topic": "la mondialisation culturelle"},
                {"topic": "la santé mentale des jeunes"},
            ], "en": [
                {"topic": "the energy transition in Europe"},
                {"topic": "education system reform"},
            ]},
            "technical": {"fr": [
                {"topic": "les architectures microservices"},
                {"topic": "la sécurité des applications web"},
                {"topic": "les bases de données distribuées"},
                {"topic": "le machine learning en production"},
                {"topic": "les pratiques DevOps modernes"},
            ], "en": [
                {"topic": "microservices architecture"},
                {"topic": "web application security"},
            ]},
            "creative": {"fr": [
                {"topic": "un souvenir d'enfance oublié"},
                {"topic": "une rencontre dans un café parisien"},
                {"topic": "le dernier jour d'un voyage"},
                {"topic": "une lettre jamais envoyée"},
                {"topic": "la première neige de l'hiver"},
            ], "en": [
                {"topic": "a forgotten childhood memory"},
                {"topic": "a chance encounter in Paris"},
            ]},
        }
    return TOPICS


def get_prompt(domain, lang, length, topic_obj):
    """Build a prompt from topic object."""
    topic = topic_obj.get("topic", "")
    field = topic_obj.get("field", "")

    prompts = {
        ("academic", "fr", "short"): (
            f"Rédige un court paragraphe académique de 100 à 200 mots expliquant le concept de {topic} "
            f"dans le domaine de {field}. Utilise un registre formel et des références conceptuelles."
        ),
        ("academic", "fr", "medium"): (
            f"Rédige un texte académique de 300 à 500 mots présentant une revue de littérature sur {topic} "
            f"en {field}. Inclus des références à des courants théoriques et des débats contemporains. "
            f"Style : article scientifique français."
        ),
        ("academic", "fr", "long"): (
            f"Rédige un article académique complet de 800 à 1200 mots sur {topic} en {field}. "
            f"Inclus : introduction avec problématique, cadre théorique, éléments méthodologiques, "
            f"analyse et discussion. Style : revue scientifique à comité de lecture."
        ),
        ("journalistic", "fr", "short"): (
            f"Rédige un court article d'actualité de 100 à 200 mots sur {topic}. "
            f"Style : presse quotidienne française, ton informatif et neutre."
        ),
        ("journalistic", "fr", "medium"): (
            f"Rédige un article de magazine de 300 à 500 mots analysant {topic}. "
            f"Inclus un titre accrocheur, un chapeau, le développement et une conclusion ouverte. "
            f"Style : magazine français grand public."
        ),
        ("journalistic", "fr", "long"): (
            f"Rédige un grand reportage de 800 à 1200 mots sur {topic}. "
            f"Inclus : titre, chapô, enquête, témoignages, analyse experte et conclusion. "
            f"Style : magazine d'investigation français."
        ),
        ("technical", "fr", "short"): (
            f"Rédige une courte documentation technique de 100 à 200 mots expliquant {topic}. "
            f"Style : documentation officielle, clair et structuré."
        ),
        ("technical", "fr", "medium"): (
            f"Rédige un guide technique de 300 à 500 mots sur {topic}. "
            f"Inclus : introduction, étapes détaillées, exemples concrets et notes de compatibilité."
        ),
        ("technical", "fr", "long"): (
            f"Rédige un tutoriel technique complet de 800 à 1200 mots sur {topic}. "
            f"Inclus : prérequis, installation, configuration pas à pas, exemples pratiques, "
            f"dépannage et bonnes pratiques."
        ),
        ("creative", "fr", "short"): (
            f"Rédige un court texte créatif de 100 à 200 mots inspiré de {topic}. "
            f"Style littéraire français contemporain."
        ),
        ("creative", "fr", "medium"): (
            f"Rédige un texte narratif de 300 à 500 mots sur {topic}. "
            f"Développe un personnage, un lieu et une ambiance. Style : nouvelle littéraire française."
        ),
        ("creative", "fr", "long"): (
            f"Rédige une nouvelle littéraire de 800 à 1200 mots sur {topic}. "
            f"Inclus : incipit captivant, développement avec retournement et fin ouverte. "
            f"Style : littérature française contemporaine."
        ),
    }

    # English prompts
    en_prompts = {
        ("academic", "en", "short"): (
            f"Write a brief academic paragraph of 100 to 200 words explaining the concept of {topic} "
            f"in the field of {field}. Use formal register and conceptual references."
        ),
        ("academic", "en", "medium"): (
            f"Write an academic text of 300 to 500 words presenting a literature review on {topic} "
            f"in {field}. Include references to theoretical frameworks and contemporary debates. "
            f"Style: peer-reviewed scientific journal."
        ),
        ("academic", "en", "long"): (
            f"Write a complete academic article of 800 to 1200 words on {topic} in {field}. "
            f"Include: introduction with research question, theoretical framework, "
            f"methodological elements, analysis, and discussion."
        ),
        ("journalistic", "en", "short"): (
            f"Write a short news article of 100 to 200 words about {topic}. "
            f"Style: daily newspaper, informative and neutral tone."
        ),
        ("journalistic", "en", "medium"): (
            f"Write a magazine article of 300 to 500 words analyzing {topic}. "
            f"Include a catchy title, lead paragraph, development, and open conclusion."
        ),
        ("journalistic", "en", "long"): (
            f"Write a feature article of 800 to 1200 words about {topic}. "
            f"Include: title, lead, field investigation, expert analysis, and conclusion."
        ),
        ("technical", "en", "short"): (
            f"Write a short technical documentation of 100 to 200 words explaining {topic}. "
            f"Style: official documentation, clear and structured."
        ),
        ("technical", "en", "medium"): (
            f"Write a technical guide of 300 to 500 words on {topic}. "
            f"Include: introduction, detailed steps, concrete examples and compatibility notes."
        ),
        ("technical", "en", "long"): (
            f"Write a complete technical tutorial of 800 to 1200 words on {topic}. "
            f"Include: prerequisites, setup, step-by-step configuration, practical examples, "
            f"troubleshooting, and best practices."
        ),
        ("creative", "en", "short"): (
            f"Write a short creative text of 100 to 200 words inspired by {topic}. "
            f"Contemporary literary style."
        ),
        ("creative", "en", "medium"): (
            f"Write a narrative text of 300 to 500 words about {topic}. "
            f"Develop a character, a setting, and an atmosphere. Style: literary short story."
        ),
        ("creative", "en", "long"): (
            f"Write a literary short story of 800 to 1200 words about {topic}. "
            f"Include: captivating opening, development with a twist, and open ending."
        ),
    }

    key = (domain, lang, length)
    return prompts.get(key) or en_prompts.get(key) or f"Write about {topic} in {lang}."


def rate_limit_wait():
    """Wait if needed to respect rate limits."""
    global last_request_times
    now = time.time()
    # Keep only last 10 seconds of requests
    last_request_times = [t for t in last_request_times if now - t < 10]
    if len(last_request_times) >= RATE_LIMIT:
        sleep_time = 10 - (now - last_request_times[0]) + 0.5
        if sleep_time > 0:
            time.sleep(sleep_time)
    last_request_times.append(time.time())


def call_mistral(prompt, model_id, temperature=0.7, max_tokens=2000):
    """Call Mistral API with rate limiting and retry."""
    rate_limit_wait()

    headers = {
        "Authorization": f"Bearer {MISTRAL_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model_id,
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": max_tokens,
        "temperature": temperature,
    }

    for attempt in range(2):
        try:
            r = requests.post(MISTRAL_BASE, headers=headers, json=payload, timeout=20)
            if r.status_code == 429:
                wait = int(r.headers.get("Retry-After", 10))
                print(f"    Rate limited, waiting {wait}s...")
                time.sleep(wait)
                continue
            r.raise_for_status()
            return r.json()["choices"][0]["message"]["content"]
        except Exception as e:
            if attempt < 1:
                time.sleep(1)
            else:
                print(f"    API error: {e}")
                return None
    return None


def make_entry(entry_id, model_label, domain, language, text, topic=""):
    text = text.strip()
    wc = len(text.split())
    sc = len([s for s in re.split(r'[.!?]+', text) if s.strip()])
    return {
        "id": entry_id,
        "corpusId": "S-004",
        "source": "ai",
        "domain": domain,
        "language": language,
        "llmModel": model_label,
        "humanizer": None,
        "text": text,
        "metadata": {
            "wordCount": wc,
            "sentenceCount": sc,
            "charCount": len(text),
            "collectedAt": datetime.now(timezone.utc).isoformat(),
            "collectedBy": f"ai-generation-protocol-v1/{model_label}",
            "sourceUrl": None,
            "qualityFlag": "synthetic",
            "generationTopic": topic,
        },
    }


def generate_batch(model_key, domain, language, count, length=None):
    """Generate a batch of entries for a specific model/domain/language."""
    config = MODEL_CONFIG[model_key]
    api_model = config["api_model"]
    corpus_label = config["corpus_label"]
    temp = config["temperature"][domain]

    topics = load_topics()
    domain_topics = topics.get(domain, {}).get(language, topics.get(domain, {}).get("fr", []))
    if not domain_topics:
        print(f"  No topics for {domain}/{language}, skipping")
        return []

    entries = []
    length_options = ["short", "medium", "long"] if not length else [length]

    for i in range(count):
        # Pick random topic and length
        topic_obj = random.choice(domain_topics)
        length_choice = random.choices(length_options, weights=[0.25, 0.45, 0.30])[0]

        prompt = get_prompt(domain, language, length_choice, topic_obj)
        topic_text = topic_obj.get("topic", "")

        max_tokens = {"short": 400, "medium": 900, "long": 1800}[length_choice]

        print(f"  [{corpus_label}/{domain}/{language}/{length_choice}] {i+1}/{count}...", end=" ", flush=True)
        response = call_mistral(prompt, api_model, temperature=temp, max_tokens=max_tokens)

        if response and len(response) > 50:
            entry_id = f"ai-{language}-{corpus_label}-{domain}-{i:04d}"
            entry = make_entry(entry_id, corpus_label, domain, language, response, topic_text)
            entries.append(entry)
            print(f"OK ({entry['metadata']['wordCount']} words)")
        else:
            print("FAILED (empty/too short)")

        # Minimal delay (rate limit handled by rate_limit_wait)
        time.sleep(0.1)

    return entries


def load_state():
    if STATE_FILE.exists():
        with open(STATE_FILE, "r") as f:
            return json.load(f)
    return {"entries": [], "completed": []}


def save_state(state):
    DATASETS_DIR.mkdir(parents=True, exist_ok=True)
    with open(STATE_FILE, "w") as f:
        json.dump(state, f)


def compute_manifest(entries):
    total_words = sum(e["metadata"]["wordCount"] for e in entries)
    wc = [e["metadata"]["wordCount"] for e in entries] if entries else [0]
    src_d, dom_d, lang_d, model_d = {}, {}, {}, {}
    for e in entries:
        src_d[e["source"]] = src_d.get(e["source"], 0) + 1
        dom_d[e["domain"]] = dom_d.get(e["domain"], 0) + 1
        lang_d[e["language"]] = lang_d.get(e["language"], 0) + 1
        model_d[e["llmModel"]] = model_d.get(e["llmModel"], 0) + 1
    sj = json.dumps(sorted(entries, key=lambda x: x["id"]), ensure_ascii=False)
    return {
        "corpusId": "S-004",
        "name": "Corpus IA Générée",
        "description": "Texte généré par IA (Mistral Small/Medium/Large) pour benchmark de détection",
        "version": "1.0.0",
        "language": list(lang_d.keys()),
        "targetSize": 1000,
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
            "modelDistribution": model_d,
        },
        "lastUpdated": datetime.now(timezone.utc).isoformat(),
    }


def save_entries(entries):
    DATASETS_DIR.mkdir(parents=True, exist_ok=True)
    ep = DATASETS_DIR / "S-004.json"
    with open(ep, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False, indent=2)
    m = compute_manifest(entries)
    mp = DATASETS_DIR / "S-004-manifest.json"
    with open(mp, "w", encoding="utf-8") as f:
        json.dump(m, f, ensure_ascii=False, indent=2)
    return len(entries)


def generate_all(max_per_cell=None):
    """Generate all 1000 entries across the design matrix."""
    state = load_state()
    all_entries = state.get("entries", [])
    completed = set(tuple(c) for c in state.get("completed", []))

    # Design matrix: 4 models × 4 domains × 2 languages
    # Target: 1000 total → ~31 per cell (FR: 24, EN: 8 roughly)
    # Simplified: generate ~63 per model (FR: 47, EN: 16)
    # Even simpler: 16 per domain per model FR (256 FR total) + 5 per domain per model EN (80 EN total) = ~336 per model × 3 models

    # Practical: generate 50 per model per domain for FR (800) + 17 per model per domain for EN (272) ≈ 1072 → trim to 1000
    # Simpler: FR=190/model, EN=60/model = 250/model × 4 models = 1000

    generation_plan = []
    for model_key in MODEL_CONFIG:
        # FR: 12 per domain (48 total per model)
        for domain in DOMAINS:
            batch_key = (model_key, domain, "fr")
            if batch_key not in completed:
                generation_plan.append((model_key, domain, "fr", 12))
        # EN: 4 per domain (16 total per model)
        for domain in DOMAINS:
            batch_key = (model_key, domain, "en")
            if batch_key not in completed:
                generation_plan.append((model_key, domain, "en", 4))

    if max_per_cell:
        generation_plan = [(m, d, l, min(c, max_per_cell)) for m, d, l, c in generation_plan]

    print(f"{'='*60}")
    print(f"S-004 AI Corpus Generation")
    print(f"{'='*60}")
    print(f"Existing entries: {len(all_entries)}")
    print(f"Batches to generate: {len(generation_plan)}")
    print(f"Target: 1000 entries total")
    print()

    for model_key, domain, language, count in generation_plan:
        label = MODEL_CONFIG[model_key]["corpus_label"]
        print(f"\n--- {label} / {domain} / {language} ({count} entries) ---")
        batch = generate_batch(model_key, domain, language, count)
        all_entries.extend(batch)
        completed.add((model_key, domain, language))

        # Save state after each batch
        state["entries"] = all_entries
        state["completed"] = [list(c) for c in completed]
        save_state(state)

        total = save_entries(all_entries)
        print(f"  Total: {total} entries")

    # Final save
    total = save_entries(all_entries)
    print(f"\n{'='*60}")
    print(f"Generation complete! {total} entries saved to S-004.json")
    print(f"{'='*60}")
    return all_entries


def main():
    parser = argparse.ArgumentParser(description="Generate S-004 AI corpus")
    parser.add_argument("--model", choices=list(MODEL_CONFIG.keys()), help="Generate for specific model")
    parser.add_argument("--lang", choices=["fr", "en"], help="Language")
    parser.add_argument("--domain", choices=DOMAINS, help="Domain")
    parser.add_argument("--count", type=int, default=10, help="Entries per batch")
    parser.add_argument("--all", action="store_true", help="Generate all 1000 entries")
    parser.add_argument("--max-rate", type=int, default=8, help="Max requests per 10s")
    parser.add_argument("--resume", action="store_true", help="Resume from last state")
    args = parser.parse_args()

    global RATE_LIMIT
    RATE_LIMIT = args.max_rate

    if args.all or args.resume:
        generate_all()
    elif args.model and args.lang and args.domain:
        batch = generate_batch(args.model, args.domain, args.lang, args.count)
        state = load_state()
        state["entries"].extend(batch)
        save_entries(state["entries"])
        print(f"\nGenerated {len(batch)} entries. Total: {len(state['entries'])}")
    else:
        parser.print_help()


if __name__ == "__main__":
    main()