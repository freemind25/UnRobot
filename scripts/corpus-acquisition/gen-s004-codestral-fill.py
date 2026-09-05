#!/usr/bin/env python3
"""Quick codestral filler - generate remaining S-004 entries to reach 1000."""
import os
import json, re, time, random
from datetime import datetime, timezone
from pathlib import Path
import requests

KEY = os.environ.get("MISTRAL_API_KEY", "")
BASE = "https://api.mistral.ai/v1/chat/completions"
MODEL = "codestral-latest"
LABEL = "codestral"

OUT = Path("/home/z/my-project/datasets/v3/S-004.json")
PROMPTS_FILE = Path("/home/z/my-project/corpora/prompts/ai-corpus-prompts.json")

DOMAINS = ["academic", "journalistic", "technical", "creative"]
TEMPS = {"academic": 0.7, "journalistic": 0.8, "technical": 0.5, "creative": 1.0}
MAX_TOKENS = {"short": 400, "medium": 750, "long": 1400}

# What we need per domain (roughly equal split of ~130)
# Remove the 114 mislabeled entries first, then generate 244 with codestral
# Or just generate 130 to reach 1000
TARGET_FILL = 130

CELL = {  # ~130 total: short=33, medium=58, long=39
    ("fr", "short"): 10, ("fr", "medium"): 18, ("fr", "long"): 12,
    ("en", "short"): 4,  ("en", "medium"): 7,  ("en", "long"): 5,  # 28 EN
    ("fr", "short2"): 9, ("fr", "medium2"): 15, ("fr", "long2"): 9,  # 33 more FR
    ("en", "short2"): 3, ("en", "medium2"): 5,  ("en", "long2"): 4,  # 12 more EN
}


def load_prompts():
    with open(PROMPTS_FILE, encoding="utf-8") as f:
        return json.load(f)


def pick_topic(prompts_data, domain, lang):
    topics = prompts_data["topics"].get(domain, {}).get(lang, [])
    if not topics:
        topics = [{"topic": "l'intelligence artificielle" if lang == "fr" else "artificial intelligence",
                    "field": "l'informatique" if lang == "fr" else "computer science"}]
    t = random.choice(topics)
    if isinstance(t, dict):
        return t.get("topic", ""), t.get("field", "")
    return t, ""


def build_prompt(prompts_data, domain, lang, length):
    topic, field = pick_topic(prompts_data, domain, lang)
    # Normalize length key
    lk = length.replace("2", "")
    templates = prompts_data["prompts"].get(domain, {}).get(lang, {}).get(lk, [])
    if not templates:
        templates = ["Rédige un texte sur {topic}." if lang == "fr" else "Write a text about {topic}."]
    template = random.choice(templates)
    try:
        prompt = template.format(topic=topic, field=field)
    except KeyError:
        prompt = template.format(topic=topic)
    return prompt, topic


def call_api(prompt, temp, max_tokens):
    for attempt in range(3):
        try:
            r = requests.post(BASE, headers={
                "Authorization": f"Bearer {KEY}",
                "Content-Type": "application/json"
            }, json={
                "model": MODEL,
                "messages": [{"role": "user", "content": prompt}],
                "max_tokens": max_tokens,
                "temperature": temp,
            }, timeout=30)
            if r.status_code == 429:
                time.sleep(5 * (attempt + 1))
                continue
            if r.status_code != 200:
                print(f"  HTTP {r.status_code}: {r.text[:80]}")
                return None
            return r.json()["choices"][0]["message"]["content"]
        except Exception as e:
            print(f"  Error: {str(e)[:60]}")
            time.sleep(2)
    return None


def main():
    prompts_data = load_prompts()

    # Load existing
    with open(OUT, encoding="utf-8") as f:
        entries = json.load(f)

    # Remove mislabeled "mistral-large" entries (actually from mistral-small-latest)
    before = len(entries)
    entries = [e for e in entries if e.get("llmModel") != "mistral-large"]
    removed = before - len(entries)
    print(f"Removed {removed} mislabeled 'mistral-large' entries. Now: {len(entries)}")

    target = 1000
    need = target - len(entries)
    print(f"Need {need} more entries with {MODEL}")

    t0 = time.time()
    total = 0

    for domain in DOMAINS:
        for (lang, length_key), count in CELL.items():
            if total >= need:
                break
            length = length_key.replace("2", "")

            count = min(count, need - total)
            if count <= 0:
                continue

            temp = TEMPS[domain]
            max_tok = MAX_TOKENS[length]
            gen = 0
            fails = 0

            print(f"\n  {domain:15s} {lang} {length:6s} ×{count}")

            while gen < count and fails < count * 3:
                prompt, topic = build_prompt(prompts_data, domain, lang, length)
                text = call_api(prompt, temp, max_tok)

                if text and len(text.strip()) > 50:
                    wc = len(text.strip().split())
                    sc = len([s for s in re.split(r'[.!?]+', text) if s.strip()])
                    entries.append({
                        "id": f"ai-{lang}-{LABEL}-{domain}-{len(entries):04d}",
                        "corpusId": "S-004",
                        "source": "ai",
                        "domain": domain,
                        "language": lang,
                        "llmModel": LABEL,
                        "humanizer": None,
                        "text": text.strip(),
                        "metadata": {
                            "wordCount": wc, "sentenceCount": sc,
                            "charCount": len(text.strip()),
                            "collectedAt": datetime.now(timezone.utc).isoformat(),
                            "collectedBy": f"ai-gen-fill/{MODEL}",
                            "sourceUrl": None, "qualityFlag": "synthetic",
                            "generationTopic": topic, "lengthVariant": length,
                            "apiModel": MODEL,
                        },
                    })
                    total += 1
                    gen += 1
                    if total % 10 == 0:
                        # Incremental save
                        tmp = OUT.with_suffix(".tmp")
                        with open(tmp, "w", encoding="utf-8") as f:
                            json.dump(entries, f, ensure_ascii=False)
                        tmp.replace(OUT)
                    if gen % 5 == 0:
                        print(f"    +{gen}/{count} {wc}w (total:{len(entries)}/{target})")
                else:
                    fails += 1

                time.sleep(0.35)

        if total >= need:
            break

    # Trim to target
    entries = entries[:target]

    # Final save
    tmp = OUT.with_suffix(".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False)
    tmp.replace(OUT)

    # Reindex all IDs
    for i, e in enumerate(entries):
        parts = e["id"].rsplit("-", 1)
        e["id"] = f"{'-'.join(parts[:-1])}-{i:04d}"

    # Final save with reindexed IDs
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False)
    tmp.replace(OUT)

    elapsed = time.time() - t0
    print(f"\n{'='*50}")
    print(f"DONE: {len(entries)} entries (+{total} codestral, -{removed} mislabeled)")
    print(f"Time: {elapsed:.0f}s | {total/elapsed*60:.0f} entries/min")

    # Stats
    models = {}
    for e in entries:
        models[e["llmModel"]] = models.get(e["llmModel"], 0) + 1
    print(f"Models: {models}")


if __name__ == "__main__":
    main()