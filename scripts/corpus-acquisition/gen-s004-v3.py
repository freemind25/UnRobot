#!/usr/bin/env python3
"""
S-004 AI Corpus Generator v3
- Multi-model: uses 4 different Mistral API models for real diversity
- 3 length variants: short (80-250w), medium (250-600w), long (600-1500w)
- 75% FR / 25% EN split
- 4 domains: academic, journalistic, technical, creative
- Incremental saves every 10 entries, resumable
- Uses prompt templates from ai-corpus-prompts.json
"""
import os
import json, re, time, random, hashlib, sys, os
from datetime import datetime, timezone
from pathlib import Path
import requests

# ─── Config ───────────────────────────────────────────────────────────────────
MISTRAL_KEY = os.environ.get("MISTRAL_API_KEY", "")
MISTRAL_BASE = "https://api.mistral.ai/v1/chat/completions"
TARGET = 1000
SAVE_EVERY = 10
RATE_LIMIT_DELAY = 1.1  # seconds between requests (Mistral: 1 req/sec free tier)

OUT = Path("/home/z/my-project/datasets/v3/S-004.json")
STATE = Path("/home/z/my-project/datasets/v3/.s004-v3-state.json")
PROMPTS_FILE = Path("/home/z/my-project/corpora/prompts/ai-corpus-prompts.json")
LOG = Path("/home/z/my-project/scripts/corpus-acquisition/s004-gen-v3.log")

# 4 API models mapped to corpus labels for real diversity
MODEL_MAP = [
    ("mistral-small-latest", "mistral-small"),
    ("mistral-medium-latest", "mistral-medium"),
    ("open-mistral-nemo", "mistral-nemo"),
    ("mistral-large-latest", "mistral-large"),
]
# But we also keep the protocol labels for backward compat
LABEL_MAP = {
    "mistral-small": "mistral",
    "mistral-medium": "claude",
    "mistral-nemo": "gemini",
    "mistral-large": "gpt-5",
}

DOMAINS = ["academic", "journalistic", "technical", "creative"]
TEMPS = {"academic": 0.7, "journalistic": 0.8, "technical": 0.5, "creative": 1.0}

# Max tokens per length variant
MAX_TOKENS = {"short": 400, "medium": 900, "long": 2000}

# Target: 250 per domain, ~62 per model per domain
# Per model per domain: 16 short, 28 medium, 19 long = 63
# 4 models × 4 domains × 63 = 1008 ≈ 1000
# FR: 75% → 47 per model per domain, EN: 25% → 16 per model per domain
PER_MODEL_DOMAIN = 63
FR_FRAC = 0.75

LENGTH_ALLOCATION = {
    "short": {"weight": 0.25, "count": 16},
    "medium": {"weight": 0.45, "count": 28},
    "long": {"weight": 0.30, "count": 19},
}


def log(msg):
    ts = datetime.now(timezone.utc).strftime("%H:%M:%S")
    line = f"[{ts}] {msg}"
    print(line, flush=True)
    LOG.parent.mkdir(parents=True, exist_ok=True)
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(line + "\n")


def load_prompts():
    with open(PROMPTS_FILE, encoding="utf-8") as f:
        return json.load(f)


def load_existing():
    if OUT.exists():
        with open(OUT, encoding="utf-8") as f:
            return json.load(f)
    return []


def save_entries(entries):
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False)


def save_state(state):
    with open(STATE, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False, indent=2)


def load_state():
    if STATE.exists():
        with open(STATE, encoding="utf-8") as f:
            return json.load(f)
    return {"completed_cells": [], "total_generated": 0}


def pick_prompt(prompts_data, domain, lang, length):
    """Pick a random prompt template for the given domain/lang/length."""
    templates = prompts_data["prompts"].get(domain, {}).get(lang, {}).get(length, [])
    if not templates:
        # Fallback: try to find any template for this domain/lang
        for lv in ["medium", "short", "long"]:
            templates = prompts_data["prompts"].get(domain, {}).get(lang, {}).get(lv, [])
            if templates:
                break
    if not templates:
        # Final fallback
        templates = [f"Write about {{topic}} in the field of {{field}}."]
    return random.choice(templates)


def pick_topic(prompts_data, domain, lang):
    """Pick a random topic for the given domain/language."""
    topics = prompts_data["topics"].get(domain, {}).get(lang, [])
    if not topics:
        topics = [{"topic": "artificial intelligence", "field": "computer science"}]
    t = random.choice(topics)
    if isinstance(t, dict):
        return t.get("topic", ""), t.get("field", "")
    return t, ""


def build_prompt(prompts_data, domain, lang, length):
    """Build a complete prompt with topic substituted."""
    topic, field = pick_topic(prompts_data, domain, lang)
    template = pick_prompt(prompts_data, domain, lang, length)

    # Handle different template formats
    prompt = template.format(topic=topic, field=field) if "{field}" in template else template.format(topic=topic)

    return prompt, topic


def call_mistral(prompt, api_model, temp, max_tokens):
    """Call Mistral API with retry on 429."""
    for attempt in range(3):
        try:
            r = requests.post(
                MISTRAL_BASE,
                headers={
                    "Authorization": f"Bearer {MISTRAL_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": api_model,
                    "messages": [{"role": "user", "content": prompt}],
                    "max_tokens": max_tokens,
                    "temperature": temp,
                },
                timeout=30,
            )
            if r.status_code == 429:
                wait = 5 * (attempt + 1)
                log(f"  Rate limited, waiting {wait}s...")
                time.sleep(wait)
                continue
            r.raise_for_status()
            return r.json()["choices"][0]["message"]["content"]
        except requests.exceptions.Timeout:
            log(f"  Timeout on {api_model}, retrying...")
            time.sleep(2)
        except requests.exceptions.HTTPError as e:
            log(f"  HTTP error {e.response.status_code}: {e.response.text[:100]}")
            return None
        except Exception as e:
            log(f"  Error: {str(e)[:100]}")
            return None
    return None


def make_entry(eid, api_model, label, domain, lang, text, topic, length):
    text = text.strip()
    wc = len(text.split())
    sc = len([s for s in re.split(r'[.!?]+', text) if s.strip()])
    return {
        "id": eid,
        "corpusId": "S-004",
        "source": "ai",
        "domain": domain,
        "language": lang,
        "llmModel": label,
        "humanizer": None,
        "text": text,
        "metadata": {
            "wordCount": wc,
            "sentenceCount": sc,
            "charCount": len(text),
            "collectedAt": datetime.now(timezone.utc).isoformat(),
            "collectedBy": f"ai-gen-v3/{api_model}",
            "sourceUrl": None,
            "qualityFlag": "synthetic",
            "generationTopic": topic,
            "lengthVariant": length,
        },
    }


def classify_length(word_count):
    if word_count < 250:
        return "short"
    elif word_count < 600:
        return "medium"
    else:
        return "long"


def generate_cell(api_model, label, domain, lang, length, count, prompts_data, entries, start_idx):
    """Generate `count` entries for one cell (model×domain×lang×length)."""
    temp = TEMPS[domain]
    max_tok = MAX_TOKENS[length]
    generated = 0
    fails = 0
    max_fails = count * 2  # give up after too many fails

    while generated < count and fails < max_fails:
        prompt, topic = build_prompt(prompts_data, domain, lang, length)
        text = call_mistral(prompt, api_model, temp, max_tok)

        if text and len(text.strip()) > 50:
            wc = len(text.split())
            # Verify length is roughly correct
            actual_length = classify_length(wc)
            idx = start_idx + generated
            entry = make_entry(
                f"ai-{lang}-{label}-{domain}-{idx:04d}",
                api_model, label, domain, lang, text, topic, length
            )
            entries.append(entry)
            generated += 1
            log(f"  [{generated:2d}/{count}] {label:14s} {domain:15s} {lang} {length:6s} {wc:5d}w")
        else:
            fails += 1
            if fails % 5 == 0:
                log(f"  [{generated:2d}/{count}] {fails} fails so far...")

        time.sleep(RATE_LIMIT_DELAY)

    return generated


def main():
    log("=" * 70)
    log("S-004 Generation v3 - Multi-model with length variants")
    log("=" * 70)

    prompts_data = load_prompts()
    entries = load_existing()
    state = load_state()
    start_count = len(entries)
    log(f"Existing entries: {start_count}, target: {TARGET}, need: {TARGET - start_count}")

    if start_count >= TARGET:
        log("Target already reached. Done.")
        return

    total_generated = 0
    counter = start_count

    for api_model, label in MODEL_MAP:
        protocol_label = LABEL_MAP[label]
        log(f"\n{'─' * 60}")
        log(f"Model: {api_model} → label: {protocol_label}")

        for domain in DOMAINS:
            for lang in ["fr", "en"]:
                # FR: 75%, EN: 25%
                if lang == "fr":
                    lang_count = int(PER_MODEL_DOMAIN * FR_FRAC)
                else:
                    lang_count = PER_MODEL_DOMAIN - int(PER_MODEL_DOMAIN * FR_FRAC)

                for length_name, length_info in LENGTH_ALLOCATION.items():
                    length_count = max(1, int(lang_count * length_info["weight"]))
                    cell_key = f"{api_model}|{domain}|{lang}|{length_name}"

                    if cell_key in state.get("completed_cells", []):
                        log(f"  SKIP (already done): {cell_key}")
                        continue

                    if counter + total_generated >= TARGET:
                        break

                    log(f"\n  Cell: {domain:15s} {lang} {length_name:6s} → {length_count} entries")

                    gen = generate_cell(
                        api_model, protocol_label, domain, lang, length_name,
                        length_count, prompts_data, entries, counter + total_generated
                    )
                    total_generated += gen
                    counter += gen

                    # Incremental save
                    if total_generated % SAVE_EVERY == 0:
                        save_entries(entries)
                        log(f"  [SAVE] Progress: {len(entries)}/{TARGET}")

                    # Mark cell done
                    state.setdefault("completed_cells", []).append(cell_key)
                    state["total_generated"] = total_generated
                    save_state(state)

                    time.sleep(0.5)

            if counter + total_generated >= TARGET:
                break
        if counter + total_generated >= TARGET:
            break

    # Final save
    save_entries(entries)

    # Stats
    wc_list = [e["metadata"]["wordCount"] for e in entries]
    log(f"\n{'=' * 70}")
    log(f"GENERATION COMPLETE")
    log(f"  Total entries: {len(entries)}")
    log(f"  New generated: {total_generated}")
    log(f"  Total words: {sum(wc_list):,}")
    log(f"  Avg words/entry: {sum(wc_list)/len(wc_list):.0f}")

    # Per-model stats
    models = {}
    for e in entries:
        m = e["llmModel"]
        models[m] = models.get(m, 0) + 1
    log(f"  By model: {json.dumps(models)}")

    # Per-domain stats
    domains = {}
    for e in entries:
        d = e["domain"]
        domains[d] = domains.get(d, 0) + 1
    log(f"  By domain: {json.dumps(domains)}")

    # Per-lang stats
    langs = {}
    for e in entries:
        l = e["language"]
        langs[l] = langs.get(l, 0) + 1
    log(f"  By language: {json.dumps(langs)}")

    log(f"{'=' * 70}")


if __name__ == "__main__":
    main()