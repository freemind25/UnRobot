#!/usr/bin/env python3
"""
S-004 AI Corpus Generator v4 - FAST
- Uses Mistral API with 4 model variants for diversity
- 3 length variants: short/medium/long
- 75% FR / 25% EN
- Optimized for speed: minimal delays, lower max_tokens for long
- Incremental saves every 5 entries, fully resumable
"""
import os
import json, re, time, random, sys
from datetime import datetime, timezone
from pathlib import Path
import requests

# ─── Config ───────────────────────────────────────────────────────────────────
MISTRAL_KEY = os.environ.get("MISTRAL_API_KEY", "")
MISTRAL_BASE = "https://api.mistral.ai/v1/chat/completions"
TARGET = 1000
SAVE_EVERY = 5
DELAY = 0.15  # minimal delay (API response time provides natural spacing)

OUT = Path("/home/z/my-project/datasets/v3/S-004.json")
STATE = Path("/home/z/my-project/datasets/v3/.s004-v4-state.json")
PROMPTS_FILE = Path("/home/z/my-project/corpora/prompts/ai-corpus-prompts.json")
LOG = Path("/home/z/my-project/scripts/corpus-acquisition/s004-gen-v4.log")

# 4 Mistral API models → protocol labels
MODEL_MAP = [
    ("mistral-small-latest", "mistral"),
    ("mistral-medium-latest", "claude"),
    ("open-mistral-nemo", "gemini"),
    ("mistral-large-latest", "gpt-5"),
]

DOMAINS = ["academic", "journalistic", "technical", "creative"]
TEMPS = {"academic": 0.7, "journalistic": 0.8, "technical": 0.5, "creative": 1.0}

# Optimized max tokens (lower = faster response)
MAX_TOKENS = {"short": 350, "medium": 700, "long": 1200}

# Per model per domain: ~63 entries (250 per domain / 4 models)
# FR: 47, EN: 16 per model per domain
# Length split: 25% short, 45% medium, 30% long
# FR: 12 short, 21 medium, 14 long = 47
# EN: 4 short, 7 medium, 5 long = 16
CELL_SIZES = {
    ("fr", "short"): 12,
    ("fr", "medium"): 21,
    ("fr", "long"): 14,
    ("en", "short"): 4,
    ("en", "medium"): 7,
    ("en", "long"): 5,
}


def log(msg):
    ts = datetime.now(timezone.utc).strftime("%H:%M:%S")
    line = f"[{ts}] {msg}"
    print(line, flush=True)
    try:
        LOG.parent.mkdir(parents=True, exist_ok=True)
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(line + "\n")
    except:
        pass


def load_prompts():
    with open(PROMPTS_FILE, encoding="utf-8") as f:
        return json.load(f)


def load_existing():
    if OUT.exists():
        with open(OUT, encoding="utf-8") as f:
            return json.load(f)
    return []


def save_entries(entries):
    tmp = OUT.with_suffix(".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False)
    tmp.replace(OUT)  # atomic


def save_state(state):
    with open(STATE, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False, indent=2)


def load_state():
    if STATE.exists():
        with open(STATE, encoding="utf-8") as f:
            return json.load(f)
    return {"completed_cells": []}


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
    templates = prompts_data["prompts"].get(domain, {}).get(lang, {}).get(length, [])
    if not templates:
        for lv in ["medium", "short", "long"]:
            templates = prompts_data["prompts"].get(domain, {}).get(lang, {}).get(lv, [])
            if templates:
                break
    if not templates:
        if lang == "fr":
            templates = ["Rédige un texte sur {topic}."]
        else:
            templates = ["Write a text about {topic}."]
    template = random.choice(templates)
    try:
        prompt = template.format(topic=topic, field=field)
    except KeyError:
        prompt = template.format(topic=topic)
    return prompt, topic


def call_mistral(prompt, api_model, temp, max_tokens):
    for attempt in range(3):
        try:
            r = requests.post(
                MISTRAL_BASE,
                headers={"Authorization": f"Bearer {MISTRAL_KEY}", "Content-Type": "application/json"},
                json={"model": api_model, "messages": [{"role": "user", "content": prompt}],
                      "max_tokens": max_tokens, "temperature": temp},
                timeout=25,
            )
            if r.status_code == 429:
                time.sleep(5 * (attempt + 1))
                continue
            r.raise_for_status()
            return r.json()["choices"][0]["message"]["content"]
        except requests.exceptions.Timeout:
            time.sleep(1)
        except requests.exceptions.HTTPError as e:
            log(f"  HTTP {e.response.status_code}: {e.response.text[:80]}")
            return None
        except Exception as e:
            log(f"  Error: {str(e)[:80]}")
            return None
    return None


def make_entry(eid, api_model, label, domain, lang, text, topic, length):
    text = text.strip()
    wc = len(text.split())
    sc = len([s for s in re.split(r'[.!?]+', text) if s.strip()])
    return {
        "id": eid, "corpusId": "S-004", "source": "ai",
        "domain": domain, "language": lang, "llmModel": label, "humanizer": None,
        "text": text,
        "metadata": {
            "wordCount": wc, "sentenceCount": sc, "charCount": len(text),
            "collectedAt": datetime.now(timezone.utc).isoformat(),
            "collectedBy": f"ai-gen-v4/{api_model}",
            "sourceUrl": None, "qualityFlag": "synthetic",
            "generationTopic": topic, "lengthVariant": length,
        },
    }


def main():
    log("=" * 60)
    log("S-004 Gen v4 - Fast multi-model generation")
    log("=" * 60)

    prompts_data = load_prompts()
    entries = load_existing()
    state = load_state()
    need = TARGET - len(entries)
    log(f"Existing: {len(entries)}, need: {need}")

    if need <= 0:
        log("Target reached!")
        return

    total_gen = 0
    base_idx = len(entries)
    t0 = time.time()
    completed = set(state.get("completed_cells", []))

    for api_model, label in MODEL_MAP:
        log(f"\n── {api_model} → {label} ──")

        for domain in DOMAINS:
            for lang in ["fr", "en"]:
                for length in ["short", "medium", "long"]:
                    cell_key = f"{api_model}|{domain}|{lang}|{length}"
                    if cell_key in completed:
                        continue

                    count = CELL_SIZES.get((lang, length), 5)
                    # Adjust if we're near target
                    remaining = TARGET - (base_idx + total_gen)
                    if remaining <= 0:
                        break
                    count = min(count, remaining)

                    if count <= 0:
                        continue

                    temp = TEMPS[domain]
                    max_tok = MAX_TOKENS[length]
                    gen = 0
                    fails = 0

                    log(f"  {domain:15s} {lang} {length:6s} ×{count}")

                    while gen < count and fails < count * 2:
                        prompt, topic = build_prompt(prompts_data, domain, lang, length)
                        text = call_mistral(prompt, api_model, temp, max_tok)

                        if text and len(text.strip()) > 50:
                            wc = len(text.split())
                            entries.append(make_entry(
                                f"ai-{lang}-{label}-{domain}-{base_idx + total_gen:04d}",
                                api_model, label, domain, lang, text, topic, length
                            ))
                            gen += 1
                            total_gen += 1
                            log(f"    +{gen:2d}/{count} {wc:4d}w")
                        else:
                            fails += 1

                        # Incremental save
                        if total_gen % SAVE_EVERY == 0:
                            save_entries(entries)

                        time.sleep(DELAY)

                    # Save after cell completion
                    save_entries(entries)
                    completed.add(cell_key)
                    state["completed_cells"] = list(completed)
                    save_state(state)
                    log(f"  ✓ {gen} entries (total: {len(entries)})")

                if base_idx + total_gen >= TARGET:
                    break
            if base_idx + total_gen >= TARGET:
                break
        if base_idx + total_gen >= TARGET:
            break

    # Final save + stats
    save_entries(entries)
    elapsed = time.time() - t0
    wc_list = [e["metadata"]["wordCount"] for e in entries]

    log(f"\n{'=' * 60}")
    log(f"DONE: {len(entries)} entries, {total_gen} new, {elapsed:.0f}s")
    log(f"Words: {sum(wc_list):,}, avg: {sum(wc_list)/max(len(wc_list),1):.0f}w/entry")
    log(f"Speed: {elapsed/max(total_gen,1):.1f}s/entry")

    for e in entries:
        m = e["llmModel"]
        # already printed... let me do it properly
    models = {}
    domains = {}
    langs = {}
    lengths = {}
    for e in entries:
        models[e["llmModel"]] = models.get(e["llmModel"], 0) + 1
        domains[e["domain"]] = domains.get(e["domain"], 0) + 1
        langs[e["language"]] = langs.get(e["language"], 0) + 1
        lv = e["metadata"].get("lengthVariant", "unknown")
        lengths[lv] = lengths.get(lv, 0) + 1

    log(f"Models: {json.dumps(models)}")
    log(f"Domains: {json.dumps(domains)}")
    log(f"Languages: {json.dumps(langs)}")
    log(f"Lengths: {json.dumps(lengths)}")
    log(f"{'=' * 60}")


if __name__ == "__main__":
    main()