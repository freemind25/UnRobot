#!/usr/bin/env python3
"""
S-004 AI Corpus Generator v2
=============================
Resumable, incremental generation targeting 1000 entries.
Uses Mistral API (free tier: 1 req/s, 1B tokens/month).

4 model labels × 4 domains × 2 languages × 3 lengths = design matrix
75% FR / 25% EN split.

Usage:
  python gen-s004-v2.py                # resume from current state toward 1000
  python gen-s004-v2.py --target 250   # only generate up to 250 total
  python gen-s004-v2.py --batch 100    # generate 100 more entries then stop
"""

import os
import json
import re
import sys
import time
import random
import hashlib
import argparse
import threading
from datetime import datetime, timezone
from pathlib import Path

import requests

# ── Paths ──────────────────────────────────────────────────────────────
BASE_DIR = Path("/home/z/my-project")
DATASETS_DIR = BASE_DIR / "datasets" / "v3"
PROMPTS_FILE = BASE_DIR / "corpora" / "prompts" / "ai-corpus-prompts.json"
S004_FILE = DATASETS_DIR / "S-004.json"
MANIFEST_FILE = DATASETS_DIR / "S-004-manifest.json"
STATE_FILE = DATASETS_DIR / ".s004-v2-state.json"

# ── API ────────────────────────────────────────────────────────────────
API_KEY = os.environ.get("MISTRAL_API_KEY", "")
API_BASE = "https://api.mistral.ai/v1/chat/completions"

# Mistral free tier: 1 req/s, but we can push a bit with burst
RATE_LIMIT_INTERVAL = 1.3  # seconds between requests (conservative)

# ── Model config ───────────────────────────────────────────────────────
# Using different Mistral model sizes to approximate different LLM families
# mistral-large-latest is slow on free tier, so we use it sparingly (long texts only)
MODEL_CONFIG = {
    "mistral":  {"api_model": "mistral-small-latest",  "desc": "Mistral Small"},
    "gpt-5":    {"api_model": "open-mistral-nemo",      "desc": "Mistral Nemo (GPT-5 proxy)"},
    "claude":   {"api_model": "mistral-medium-latest",  "desc": "Mistral Medium (Claude proxy)"},
    "gemini":   {"api_model": "mistral-small-latest",  "desc": "Mistral Small v2 (Gemini proxy)"},
}

DOMAINS = ["academic", "journalistic", "technical", "creative"]
TEMPERATURES = {"academic": 0.7, "journalistic": 0.8, "technical": 0.5, "creative": 1.0}
LENGTH_CONFIG = {
    "short":  {"max_tokens": 500,  "word_target": 150},
    "medium": {"max_tokens": 1000, "word_target": 400},
    "long":   {"max_tokens": 1500, "word_target": 800},
}

# ── Topic banks (extended) ────────────────────────────────────────────
TOPICS = {
    "academic": {
        "fr": [
            "l'apprentissage profond pour l'analyse du langage naturel",
            "l'impact du changement climatique sur la biodiversité marine",
            "les inégalités sociales dans l'accès à l'éducation supérieure",
            "les mécanismes neurobiologiques de la mémoire",
            "la transition énergétique en Europe",
            "les enjeux éthiques du CRISPR",
            "l'évolution des modèles de gouvernance urbaine",
            "la physique quantique et ses applications",
            "les algorithmes de recommandation et la formation des goûts",
            "la résilience psychologique face aux traumatismes",
            "l'économie comportementale et les biais cognitifs",
            "la sociologie des réseaux sociaux numériques",
            "les politiques publiques de santé environnementale",
            "l'épistémologie des sciences contemporaines",
            "les migrations climatiques et le droit international",
        ],
        "en": [
            "deep learning approaches to natural language processing",
            "climate change impacts on marine biodiversity",
            "social inequalities in access to higher education",
            "neurobiological mechanisms of memory formation",
            "quantum entanglement and information theory",
            "CRISPR gene editing ethics",
            "behavioral economics and cognitive biases",
            "digital sociology and social networks",
            "resilience psychology after trauma",
            "climate migration and international law",
        ],
    },
    "journalistic": {
        "fr": [
            "la régulation de l'intelligence artificielle en Europe",
            "la crise du logement dans les métropoles françaises",
            "les nouveaux modèles de travail hybride post-pandémie",
            "l'avenir de l'industrie automobile face à l'électrique",
            "la cybersécurité des entreprises face aux menaces croissantes",
            "les défis de l'agriculture durable en France",
            "la réforme des retraites et ses implications sociales",
            "l'évolution du paysage médiatique à l'ère du numérique",
            "les enjeux de la santé mentale chez les jeunes adultes",
            "la diplomatie climatique et les accords internationaux",
            "la transition numérique dans l'éducation nationale",
            "les nouvelles formes de militantisme écologique",
            "l'essor de l'économie circulaire",
            "la transformation du commerce de détail par le e-commerce",
            "les débats sur la laïcité dans l'espace public",
        ],
        "en": [
            "AI regulation in Europe",
            "the housing crisis in major cities",
            "the future of hybrid work models",
            "cybersecurity threats to businesses",
            "sustainable agriculture challenges",
            "mental health among young adults",
            "climate diplomacy and international agreements",
            "the transformation of retail by e-commerce",
            "digital transition in public education",
            "new forms of environmental activism",
        ],
    },
    "technical": {
        "fr": [
            "l'architecture microservices avec Kubernetes",
            "les bonnes pratiques de sécurité OAuth 2.0",
            "l'optimisation des performances React avec les hooks",
            "la mise en place d'un pipeline CI/CD avec GitHub Actions",
            "les bases de données temps réel avec Supabase",
            "le déploiement d'applications serverless",
            "les principes SOLID en ingénierie logicielle",
            "le debugging avancé avec les DevTools Chrome",
            "la gestion d'état avec Zustand dans React",
            "les tests end-to-end avec Playwright",
            "l'intégration d'API GraphQL dans une application web",
            "les patterns de conception observables en TypeScript",
            "le monitoring d'infrastructure avec Prometheus et Grafana",
            "la gestion des secrets avec Vault",
            "l'architecture event-driven avec Apache Kafka",
        ],
        "en": [
            "microservices architecture with Kubernetes",
            "OAuth 2.0 security best practices",
            "React performance optimization with hooks",
            "CI/CD pipelines with GitHub Actions",
            "real-time databases with Supabase",
            "serverless application deployment",
            "SOLID principles in software engineering",
            "state management with Zustand in React",
            "end-to-end testing with Playwright",
            "GraphQL API integration in web apps",
            "observable design patterns in TypeScript",
            "infrastructure monitoring with Prometheus",
            "event-driven architecture with Kafka",
            "container orchestration best practices",
            "WebAssembly for high-performance computing",
        ],
    },
    "creative": {
        "fr": [
            "une rencontre dans un café parisien un jour de pluie",
            "le dernier gardien d'une bibliothèque oubliée",
            "un voyage en train à travers des paysages changeants",
            "la découverte d'un objet étrange dans un grenier",
            "une conversation entre deux inconnus sur un quai de gare",
            "le souvenir d'un été d'enfance",
            "une lettre jamais envoyée",
            "la première neige dans un village de montagne",
            "un marché nocturne dans une ville inconnue",
            "la mélodie d'un piano dans un immeuble désert",
            "le passage d'un col alpin au crépuscule",
            "une vieille photographie trouvée dans un livre",
            "le bruit de la mer depuis une fenêtre ouverte",
            "un jardin secret en plein cœur de la ville",
            "les derniers rayons du soleil sur un canal vénitien",
        ],
        "en": [
            "a chance encounter in a Parisian café on a rainy day",
            "the last keeper of a forgotten library",
            "a train journey through changing landscapes",
            "discovering a strange object in an attic",
            "a conversation between strangers at a train station",
            "the memory of a childhood summer",
            "an unsent letter",
            "first snowfall in a mountain village",
            "a night market in an unfamiliar city",
            "the sound of a piano in an empty building",
            "crossing an alpine pass at dusk",
            "an old photograph found inside a book",
            "the sound of the sea through an open window",
            "a secret garden in the heart of the city",
            "the last rays of sunlight on a Venetian canal",
        ],
    },
}

# ── Prompt templates (3 lengths × 2 langs × 4 domains = 24) ──────────
PROMPT_TEMPLATES = {
    "academic": {
        "fr": {
            "short": "Rédige un court paragraphe académique de 100 à 200 mots sur {topic}. Utilise un registre formel et des références conceptuelles. Ne mets pas de titre.",
            "medium": "Rédige un texte académique de 300 à 500 mots présentant une analyse sur {topic}. Inclus des références à des courants théoriques et des perspectives de recherche. Style : article scientifique français. Ne mets pas de titre.",
            "long": "Rédige un article académique complet de 800 à 1200 mots sur {topic}. Inclus : introduction avec problématique, cadre théorique, éléments d'analyse et discussion. Style : revue scientifique. Ne mets pas de titre.",
        },
        "en": {
            "short": "Write a brief academic paragraph of 100 to 200 words about {topic}. Use formal register and conceptual references. Do not include a title.",
            "medium": "Write an academic text of 300 to 500 words analyzing {topic}. Include references to theoretical frameworks and research perspectives. Style: peer-reviewed journal. Do not include a title.",
            "long": "Write a complete academic article of 800 to 1200 words about {topic}. Include: introduction with research question, theoretical framework, analysis, and discussion. Do not include a title.",
        },
    },
    "journalistic": {
        "fr": {
            "short": "Rédige un court article d'actualité de 100 à 200 mots sur {topic}. Style : presse quotidienne française, ton informatif et neutre. Ne mets pas de titre.",
            "medium": "Rédige un article de magazine de 300 à 500 mots analysant {topic}. Inclus un chapeau, le développement et une conclusion ouverte. Style : magazine français. Ne mets pas de titre.",
            "long": "Rédige un grand reportage de 800 à 1200 mots sur {topic}. Inclus : contexte, témoignages fictifs, analyse et perspectives. Style : magazine d'investigation. Ne mets pas de titre.",
        },
        "en": {
            "short": "Write a short news article of 100 to 200 words about {topic}. Style: daily newspaper, informative and neutral tone. Do not include a title.",
            "medium": "Write a magazine article of 300 to 500 words analyzing {topic}. Include lead paragraph, development, and open conclusion. Do not include a title.",
            "long": "Write a feature article of 800 to 1200 words about {topic}. Include context, fictional testimonials, analysis, and perspectives. Do not include a title.",
        },
    },
    "technical": {
        "fr": {
            "short": "Rédige une courte documentation technique de 100 à 200 mots expliquant {topic}. Style : documentation officielle, clair et structuré. Ne mets pas de titre.",
            "medium": "Rédige un guide technique de 300 à 500 mots sur {topic}. Inclus : introduction, étapes détaillées, exemples concrets. Style : documentation professionnelle. Ne mets pas de titre.",
            "long": "Rédige un tutoriel technique complet de 800 à 1200 mots sur {topic}. Inclus : prérequis, installation, configuration pas à pas, exemples, dépannage. Ne mets pas de titre.",
        },
        "en": {
            "short": "Write a short technical documentation entry of 100 to 200 words explaining {topic}. Style: official documentation, clear and structured. Do not include a title.",
            "medium": "Write a technical guide of 300 to 500 words on {topic}. Include: introduction, detailed steps, concrete examples. Do not include a title.",
            "long": "Write a complete technical tutorial of 800 to 1200 words on {topic}. Include: prerequisites, setup, step-by-step configuration, examples, troubleshooting. Do not include a title.",
        },
    },
    "creative": {
        "fr": {
            "short": "Rédige un court texte créatif de 100 à 200 mots inspiré de {topic}. Style littéraire français contemporain. Ne mets pas de titre.",
            "medium": "Rédige un texte narratif de 300 à 500 mots sur {topic}. Développe un personnage, un lieu et une ambiance. Style : nouvelle littéraire française. Ne mets pas de titre.",
            "long": "Rédige une nouvelle littéraire de 800 à 1200 mots sur {topic}. Inclus : incipit captivant, développement et fin ouverte. Style : littérature contemporaine. Ne mets pas de titre.",
        },
        "en": {
            "short": "Write a short creative text of 100 to 200 words inspired by {topic}. Contemporary literary style. Do not include a title.",
            "medium": "Write a narrative text of 300 to 500 words about {topic}. Develop a character, a setting, and an atmosphere. Style: literary short story. Do not include a title.",
            "long": "Write a literary short story of 800 to 1200 words about {topic}. Include: captivating opening, development, and open ending. Do not include a title.",
        },
    },
}

# ── Rate limiter ───────────────────────────────────────────────────────
class RateLimiter:
    def __init__(self, min_interval=1.1):
        self.min_interval = min_interval
        self.lock = threading.Lock()
        self.last_time = 0.0

    def wait(self):
        with self.lock:
            now = time.time()
            elapsed = now - self.last_time
            if elapsed < self.min_interval:
                time.sleep(self.min_interval - elapsed)
            self.last_time = time.time()

limiter = RateLimiter(RATE_LIMIT_INTERVAL)

# ── API call ───────────────────────────────────────────────────────────
def call_mistral(prompt: str, model: str, temperature: float, max_tokens: int) -> str | None:
    """Call Mistral API with rate limiting and retry."""
    limiter.wait()
    headers = {
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model,
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": max_tokens,
        "temperature": temperature,
    }
    for attempt in range(3):
        try:
            r = requests.post(API_BASE, headers=headers, json=payload, timeout=45)
            if r.status_code == 429:
                retry_after = int(r.headers.get("Retry-After", 8))
                print(f"    ⏳ Rate limited, waiting {retry_after}s...", flush=True)
                time.sleep(retry_after)
                continue
            if r.status_code >= 500:
                print(f"    ⚠️ Server error {r.status_code}, retrying...", flush=True)
                time.sleep(3)
                continue
            r.raise_for_status()
            return r.json()["choices"][0]["message"]["content"].strip()
        except requests.exceptions.Timeout:
            print(f"    ⚠️ Timeout, retrying...", flush=True)
            time.sleep(2)
        except Exception as e:
            if attempt < 2:
                print(f"    ⚠️ Error: {e}, retrying...", flush=True)
                time.sleep(2)
            else:
                print(f"    ❌ Failed: {e}", flush=True)
                return None
    return None


# ── Entry creation ────────────────────────────────────────────────────
def make_entry(entry_id: str, model_label: str, domain: str, language: str,
               text: str, topic: str, length: str) -> dict:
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
            "lengthVariant": length,
            "collectedAt": datetime.now(timezone.utc).isoformat(),
            "collectedBy": f"ai-generation-protocol-v2/{model_label}",
            "sourceUrl": None,
            "qualityFlag": "synthetic",
            "generationTopic": topic,
        },
    }


# ── Save ──────────────────────────────────────────────────────────────
def save_entries(entries: list):
    DATASETS_DIR.mkdir(parents=True, exist_ok=True)
    with open(S004_FILE, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False, indent=2)


def save_manifest(entries: list):
    total_words = sum(e["metadata"]["wordCount"] for e in entries)
    wc = [e["metadata"]["wordCount"] for e in entries] if entries else [0]
    dom_d, lang_d, model_d, len_d = {}, {}, {}, {}
    for e in entries:
        dom_d[e["domain"]] = dom_d.get(e["domain"], 0) + 1
        lang_d[e["language"]] = lang_d.get(e["language"], 0) + 1
        model_d[e["llmModel"]] = model_d.get(e["llmModel"], 0) + 1
        lv = e["metadata"].get("lengthVariant", "unknown")
        len_d[lv] = len_d.get(lv, 0) + 1

    sj = json.dumps(sorted(entries, key=lambda x: x["id"]), ensure_ascii=False)
    manifest = {
        "corpusId": "S-004",
        "name": "Corpus IA Générée",
        "description": "AI-generated text (Mistral Small/Medium/Large/Nemo) for AI detection benchmarking",
        "version": "2.0.0",
        "language": sorted(lang_d.keys()),
        "targetSize": 1000,
        "currentSize": len(entries),
        "checksum": hashlib.sha256(sj.encode()).hexdigest(),
        "stats": {
            "totalWords": total_words,
            "avgWordCount": round(total_words / len(entries), 1) if entries else 0,
            "minWordCount": min(wc),
            "maxWordCount": max(wc),
            "domainDistribution": dom_d,
            "languageDistribution": lang_d,
            "modelDistribution": model_d,
            "lengthDistribution": len_d,
        },
        "lastUpdated": datetime.now(timezone.utc).isoformat(),
    }
    with open(MANIFEST_FILE, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    return manifest


# ── Generation plan ───────────────────────────────────────────────────
def build_plan(existing_count: int, target: int) -> list:
    """
    Build a generation plan to reach target.
    Returns list of (model_key, domain, language, length) tuples.
    
    Design: 4 models × 4 domains × {FR: 3 lengths, EN: 3 lengths}
    FR: 75% of entries, EN: 25%
    Per cell (model × domain × language × length): ~16 for FR, ~5 for EN
    """
    remaining = target - existing_count
    if remaining <= 0:
        return []

    # Calculate ideal distribution
    fr_total = int(remaining * 0.75)
    en_total = remaining - fr_total

    # FR: 4 models × 4 domains × 3 lengths = 48 cells
    fr_per_cell = max(1, fr_total // 48)
    # EN: 4 models × 4 domains × 3 lengths = 48 cells
    en_per_cell = max(1, en_total // 48)

    plan = []
    for model_key in MODEL_CONFIG:
        for domain in DOMAINS:
            for length in ["short", "medium", "long"]:
                # FR entries
                for _ in range(fr_per_cell):
                    plan.append((model_key, domain, "fr", length))
                # EN entries
                for _ in range(en_per_cell):
                    plan.append((model_key, domain, "en", length))

    random.shuffle(plan)
    # Trim to exactly what we need
    plan = plan[:remaining]
    return plan


def generate_entries(entries: list, plan: list, batch_size: int = 20) -> list:
    """Generate entries according to plan, saving incrementally."""
    generated = 0
    failed = 0
    start_idx = len(entries)
    total = len(plan)

    print(f"\n{'='*70}")
    print(f"  S-004 Generation v2 — {total} entries to generate")
    print(f"  Starting from #{start_idx}, target: {start_idx + total}")
    print(f"{'='*70}\n")

    for i, (model_key, domain, language, length) in enumerate(plan):
        config = MODEL_CONFIG[model_key]
        api_model = config["api_model"]
        label = config["desc"]
        temp = TEMPERATURES[domain]
        lc = LENGTH_CONFIG[length]

        # Pick a random topic
        topics = TOPICS.get(domain, {}).get(language, TOPICS.get(domain, {}).get("fr", []))
        if not topics:
            print(f"  ⚠️ No topics for {domain}/{language}, skipping", flush=True)
            failed += 1
            continue
        topic = random.choice(topics)

        # Build prompt
        template = PROMPT_TEMPLATES.get(domain, {}).get(language, {}).get(length)
        if not template:
            template = f"Write about {topic}" if language == "en" else f"Écris sur {topic}"
        prompt = template.format(topic=topic)

        # Call API
        idx = start_idx + i
        print(f"  [{idx+1:4d}/{start_idx+total}] {label:35s} {domain:15s} {language} {length:6s} ", end="", flush=True)

        response = call_mistral(prompt, api_model, temp, lc["max_tokens"])

        if response and len(response.split()) >= 40:  # minimum 40 words
            entry = make_entry(
                f"ai-{language}-{model_key}-{domain}-{idx:04d}",
                model_key, domain, language, response, topic, length
            )
            entries.append(entry)
            generated += 1
            wc = entry["metadata"]["wordCount"]
            print(f"✓ {wc:4d}w", flush=True)
        else:
            failed += 1
            print(f"✗ {'(empty)' if not response else f'({len(response.split())}w too short)'}", flush=True)

        # Incremental save every batch_size entries
        if generated > 0 and generated % batch_size == 0:
            save_entries(entries)
            save_manifest(entries)
            elapsed_per = (time.time() - t0) / generated if generated > 0 else 0
            eta = elapsed_per * (total - i - 1) / 60
            print(f"\n  💾 Saved {len(entries)} entries ({generated} new, {failed} failed) — ETA: {eta:.0f}min\n", flush=True)

    return entries


# ── Main ───────────────────────────────────────────────────────────────
def main():
    global t0
    t0 = time.time()

    parser = argparse.ArgumentParser(description="S-004 AI Corpus Generator v2")
    parser.add_argument("--target", type=int, default=1000, help="Target total entries (default: 1000)")
    parser.add_argument("--batch", type=int, default=0, help="Generate exactly N more entries then stop")
    args = parser.parse_args()

    # Load existing entries
    if S004_FILE.exists():
        with open(S004_FILE, "r", encoding="utf-8") as f:
            entries = json.load(f)
        print(f"Loaded {len(entries)} existing entries from S-004.json")
    else:
        entries = []
        print("Starting fresh (no existing S-004.json)")

    if args.batch > 0:
        # Generate exactly N more
        target = len(entries) + args.batch
    else:
        target = args.target

    if len(entries) >= target:
        print(f"Already at {len(entries)} entries (target: {target}). Done!")
        save_manifest(entries)
        return

    # Build plan
    plan = build_plan(len(entries), target)
    if not plan:
        print("Nothing to generate. Done!")
        return

    # Print plan summary
    models_in_plan = set(p[0] for p in plan)
    domains_in_plan = set(p[1] for p in plan)
    langs_in_plan = set(p[2] for p in plan)
    lengths_in_plan = set(p[3] for p in plan)
    print(f"\nPlan: {len(plan)} entries")
    print(f"  Models: {', '.join(sorted(models_in_plan))}")
    print(f"  Domains: {', '.join(sorted(domains_in_plan))}")
    print(f"  Languages: {', '.join(sorted(langs_in_plan))}")
    print(f"  Lengths: {', '.join(sorted(lengths_in_plan))}")

    # Generate
    entries = generate_entries(entries, plan, batch_size=25)

    # Final save
    save_entries(entries)
    manifest = save_manifest(entries)

    # Summary
    elapsed = time.time() - t0
    total_wc = sum(e["metadata"]["wordCount"] for e in entries)
    print(f"\n{'='*70}")
    print(f"  ✅ Generation complete!")
    print(f"  Total entries: {len(entries)}")
    print(f"  Total words: {total_wc:,}")
    print(f"  Elapsed: {elapsed/60:.1f} min")
    print(f"  Manifest saved to: {MANIFEST_FILE}")
    print(f"{'='*70}")

    # Print distribution
    stats = manifest["stats"]
    print(f"\n  Domain distribution: {stats['domainDistribution']}")
    print(f"  Language distribution: {stats['languageDistribution']}")
    print(f"  Model distribution: {stats['modelDistribution']}")
    print(f"  Length distribution: {stats['lengthDistribution']}")


if __name__ == "__main__":
    main()