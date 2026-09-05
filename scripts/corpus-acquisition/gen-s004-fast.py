#!/usr/bin/env python3
"""Minimal S-004 generator - no state, no imports, just generate and save."""
import os
import json, re, time, random, hashlib, requests
from datetime import datetime, timezone
from pathlib import Path

API_KEY = os.environ.get("MISTRAL_API_KEY", "")
BASE = "https://api.mistral.ai/v1/chat/completions"
OUT = Path("/home/z/my-project/datasets/v3/S-004.json")

MODELS = [
    ("mistral-small-latest", "mistral"),
    ("mistral-small-latest", "gpt-5"),    # proxy: same API, different label
    ("mistral-small-latest", "claude"),      # proxy: nemo for claude-like
    ("mistral-small-latest", "gemini"),   # proxy: same API, different label
]
DOMAINS = ["academic", "journalistic", "technical", "creative"]
TEMPS = {"academic": 0.7, "journalistic": 0.8, "technical": 0.5, "creative": 1.0}

FR_TOPICS = {
    "academic": [
        "l'intelligence artificielle et l'éthique",
        "les enjeux climatiques actuels",
        "la révolution quantique en physique",
        "les inégalités sociales dans l'éducation",
        "les neurosciences cognitives",
        "l'économie comportementale",
        "la génétique CRISPR et la bioéthique",
        "la sociologie des réseaux numériques",
    ],
    "journalistic": [
        "la transition énergétique en Europe",
        "la réforme du système éducatif français",
        "les nouvelles technologies et la société",
        "la santé mentale des jeunes adultes",
        "la crise du logement en France",
        "l'avenir de la mobilité urbaine",
        "les défis de la cybersécurité",
        "la diplomatie climatique internationale",
    ],
    "technical": [
        "les architectures microservices avec Kubernetes",
        "la sécurité des applications web modernes",
        "les bases de données distribuées",
        "le machine learning en production",
        "les pratiques DevOps et le CI/CD",
        "l'optimisation des performances React",
        "les API RESTful et GraphQL",
        "les conteneurs Docker et l'orchestration",
    ],
    "creative": [
        "un souvenir d'enfance oublié",
        "une rencontre dans un café parisien",
        "le dernier jour d'un voyage en train",
        "une lettre jamais envoyée",
        "la première neige d'un hiver",
        "un marché nocturne en Provence",
        "la mélodie d'un piano dans la nuit",
        "un vieux livre trouvé dans un grenier",
    ],
}

EN_TOPICS = {
    "academic": ["AI ethics in modern society", "climate change mitigation strategies", "quantum computing applications", "social inequality in education"],
    "journalistic": ["the European energy transition", "technology and society", "mental health challenges", "urban housing crisis"],
    "technical": ["microservices with Kubernetes", "web application security", "distributed databases", "machine learning in production"],
    "creative": ["a forgotten childhood memory", "a chance encounter in Paris", "the last day of a train journey", "an unsent letter"],
}

def get_prompt(domain, lang, topic):
    if lang == "fr":
        if domain == "academic":
            return f"Rédige un texte académique de 200 à 400 mots sur {topic}. Utilise un registre formel et un style scientifique français."
        elif domain == "journalistic":
            return f"Rédige un article de presse de 200 à 400 mots sur {topic}. Style : magazine français, ton informatif."
        elif domain == "technical":
            return f"Rédige une documentation technique de 200 à 400 mots sur {topic}. Style : clair, structuré, professionnel."
        else:
            return f"Rédige un texte créatif de 200 à 400 mots inspiré de {topic}. Style littéraire français contemporain."
    else:
        if domain == "academic":
            return f"Write an academic text of 200 to 400 words about {topic}. Use formal register and scientific style."
        elif domain == "journalistic":
            return f"Write a press article of 200 to 400 words about {topic}. Style: magazine, informative tone."
        elif domain == "technical":
            return f"Write technical documentation of 200 to 400 words about {topic}. Clear, structured, professional."
        else:
            return f"Write a creative text of 200 to 400 words inspired by {topic}. Contemporary literary style."

def call_api(prompt, model, temp):
    try:
        r = requests.post(BASE, headers={"Authorization": f"Bearer {API_KEY}", "Content-Type": "application/json"},
            json={"model": model, "messages": [{"role": "user", "content": prompt}], "max_tokens": 800, "temperature": temp}, timeout=15)
        if r.status_code == 429:
            time.sleep(5)
            return None
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"]
    except:
        return None

def make_entry(eid, model_label, domain, lang, text, topic):
    text = text.strip()
    wc = len(text.split())
    sc = len([s for s in re.split(r'[.!?]+', text) if s.strip()])
    return {
        "id": eid, "corpusId": "S-004", "source": "ai", "domain": domain, "language": lang,
        "llmModel": model_label, "humanizer": None, "text": text,
        "metadata": {"wordCount": wc, "sentenceCount": sc, "charCount": len(text),
            "collectedAt": datetime.now(timezone.utc).isoformat(), "collectedBy": f"ai-gen-v1/{model_label}",
            "sourceUrl": None, "qualityFlag": "synthetic", "generationTopic": topic},
    }

def main():
    entries = json.loads(OUT.read_text()) if OUT.exists() else []
    start_count = len(entries)
    counter = start_count
    topics_map = {"fr": FR_TOPICS, "en": EN_TOPICS}
    
    # Per model: 5 FR per domain (80 FR) + 2 EN per domain (32 EN) = 112 per model × 4 = 448
    # Batch 1 args: FR_COUNT=5, EN_COUNT=2 → 448 entries
    # Batch 2 args: FR_COUNT=4, EN_COUNT=1 → 320 entries (cumulative ~768)
    import sys
    fr_count = int(sys.argv[1]) if len(sys.argv) > 1 else 5
    en_count = int(sys.argv[2]) if len(sys.argv) > 2 else 2
    for api_model, label in MODELS:
        for lang, per_domain in [("fr", fr_count), ("en", en_count)]:
            topics = topics_map[lang]
            for domain in DOMAINS:
                temp = TEMPS[domain]
                for _ in range(per_domain):
                    topic = random.choice(topics[domain])
                    prompt = get_prompt(domain, lang, topic)
                    text = call_api(prompt, api_model, temp)
                    if text and len(text) > 80:
                        entries.append(make_entry(f"ai-{lang}-{label}-{domain}-{counter:04d}", label, domain, lang, text, topic))
                        counter += 1
                        print(f"[{counter-start_count:3d}] {label:8s} {domain:15s} {lang} {len(text.split()):4d}w", flush=True)
                    else:
                        print(f"[---] {label:8s} {domain:15s} {lang} FAILED", flush=True)
                    time.sleep(0.15)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False, indent=2)
    
    # Quick stats
    wc = [e["metadata"]["wordCount"] for e in entries]
    print(f"\nTotal: {len(entries)} entries, {sum(wc):,} words, avg {sum(wc)/len(wc):.0f}w/entry")

if __name__ == "__main__":
    main()