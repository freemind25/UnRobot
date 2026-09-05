#!/usr/bin/env python3
"""
S-004 Generator v8 - SIMPLE SYNC CHUNKS
Runs in foreground, generates N entries, saves state.
Call multiple times: python3 gen-s004-v8.py --chunk 50
"""
import os
import json, re, time, random, signal, sys
from datetime import datetime, timezone
from pathlib import Path
import urllib.request
import ssl

# ─── Config ───────────────────────────────────────────────────────────────────
KEY = os.environ.get("MISTRAL_API_KEY", "")
URL = "https://api.mistral.ai/v1/chat/completions"
TARGET = 1000

BASE = Path("/home/z/my-project")
OUT = BASE / "datasets/v3/S-004.json"
STATE = BASE / "datasets/v3/.s004-v8-state.json"
PROMPTS = BASE / "corpora/prompts/ai-corpus-prompts.json"

MODELS = [
    ("mistral-small-latest", "mistral-small"),
    ("open-mistral-nemo", "mistral-nemo"),
    ("mistral-medium-latest", "mistral-medium"),
    ("mistral-large-latest", "mistral-large"),
]

DOMAINS = ["academic", "journalistic", "technical", "creative"]
TEMPS = {"academic": 0.7, "journalistic": 0.8, "technical": 0.5, "creative": 1.0}
MAX_TOKENS = {"short": 400, "medium": 750, "long": 1400}

CELL = {
    ("fr", "short"): 12, ("fr", "medium"): 21, ("fr", "long"): 14,
    ("en", "short"): 4,  ("en", "medium"): 7,  ("en", "long"): 5,
}

CHUNK_SIZE = 50  # entries per run


def log(msg):
    ts = datetime.now(timezone.utc).strftime("%H:%M:%S")
    print(f"[{ts}] {msg}", flush=True)


def api_call(model, prompt, temp, max_tok):
    """Synchronous API call using urllib."""
    body = json.dumps({
        "model": model,
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": max_tok,
        "temperature": temp,
    }).encode()

    req = urllib.request.Request(URL, data=body, headers={
        "Authorization": f"Bearer {KEY}",
        "Content-Type": "application/json",
    })

    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = json.loads(resp.read())
                return data["choices"][0]["message"]["content"]
        except urllib.error.HTTPError as e:
            if e.code == 429:
                log(f"  429, wait {5*(attempt+1)}s")
                time.sleep(5 * (attempt + 1))
                continue
            log(f"  HTTP {e.code}")
            return None
        except Exception as e:
            log(f"  err: {str(e)[:80]}")
            time.sleep(2)
    return None


def get_prompt(pd, domain, lang, length):
    topics = pd["topics"].get(domain, {}).get(lang, [])
    if not topics:
        topics = [{"topic": "l'IA" if lang == "fr" else "AI", "field": "CS"}]
    t = random.choice(topics)
    topic = t.get("topic", t) if isinstance(t, dict) else t
    field = t.get("field", "") if isinstance(t, dict) else ""

    templates = pd["prompts"].get(domain, {}).get(lang, {}).get(length, [])
    if not templates:
        for lv in ["medium", "short", "long"]:
            templates = pd["prompts"].get(domain, {}).get(lang, {}).get(lv, [])
            if templates:
                break
    if not templates:
        templates = ["Écris un texte sur {topic}." if lang == "fr" else "Write about {topic}."]

    tmpl = random.choice(templates)
    try:
        return tmpl.format(topic=topic, field=field), topic
    except KeyError:
        return tmpl.format(topic=topic), topic


def main():
    # Parse args
    chunk = CHUNK_SIZE
    for arg in sys.argv[1:]:
        if arg.startswith("--chunk="):
            chunk = int(arg.split("=")[1])

    # Load state
    if STATE.exists():
        state = json.load(open(STATE))
    else:
        state = {"cell_progress": {}, "count": 0, "model_idx": 0, "domain_idx": 0,
                 "lang_idx": 0, "length_idx": 0, "cell_gen": 0}

    # Load existing entries
    if OUT.exists() and OUT.stat().st_size > 5:
        entries = json.load(open(OUT))
    else:
        entries = []

    count = len(entries)
    pd = json.load(open(PROMPTS, encoding="utf-8"))

    log(f"S-004 v8 | {count}/{TARGET} | chunk={chunk}")

    if count >= TARGET:
        log("TARGET REACHED")
        return

    # Round-robin through models, domains, langs, lengths
    mi = state.get("model_idx", 0)
    di = state.get("domain_idx", 0)
    li = state.get("lang_idx", 0)
    ki = state.get("length_idx", 0)
    cell_gen = state.get("cell_gen", 0)

    # Calculate total needed per cell for this position
    lang = ["fr", "en"][li % 2]
    length = ["short", "medium", "long"][ki % 3]
    cell_need = CELL.get((lang, length), 5)

    # Figure out how many cells are done for this (model, domain, lang, length)
    # Use a simple counter approach
    generated = 0
    t0 = time.time()
    fails = 0

    while generated < chunk and count < TARGET and fails < chunk * 3:
        api_model, label = MODELS[mi % len(MODELS)]
        domain = DOMAINS[di % len(DOMAINS)]
        lang = ["fr", "en"][li % 2]
        length = ["short", "medium", "long"][ki % 3]

        temp = TEMPS[domain]
        mtok = MAX_TOKENS[length]

        prompt, topic = get_prompt(pd, domain, lang, length)
        text = api_call(api_model, prompt, temp, mtok)

        if text and len(text.strip()) > 50:
            wc = len(text.split())
            sc = len([s for s in re.split(r'[.!?]+', text) if s.strip()])
            entry = {
                "id": f"ai-{lang}-{label}-{domain}-{count:04d}",
                "corpusId": "S-004", "source": "ai",
                "domain": domain, "language": lang,
                "llmModel": label, "humanizer": None,
                "text": text.strip(),
                "metadata": {
                    "wordCount": wc, "sentenceCount": sc,
                    "charCount": len(text),
                    "collectedAt": datetime.now(timezone.utc).isoformat(),
                    "collectedBy": f"ai-gen-v8/{api_model}",
                    "sourceUrl": None, "qualityFlag": "synthetic",
                    "generationTopic": topic,
                    "lengthVariant": length,
                    "apiModel": api_model,
                },
            }
            entries.append(entry)
            count += 1
            generated += 1
            fails = 0

            if generated % 10 == 0:
                elapsed = time.time() - t0
                log(f"  +{generated}/{chunk} ({count}/{TARGET}) {elapsed:.0f}s")
        else:
            fails += 1

        # Cycle to next model/domain/lang/length for diversity
        mi += 1
        if mi % len(MODELS) == 0:
            di += 1
            if di % len(DOMAINS) == 0:
                li += 1
                if li % 2 == 0:
                    ki += 1

        time.sleep(0.2)

    # Save
    tmp = OUT.with_suffix(".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False)
    tmp.replace(OUT)

    # Update state
    state["count"] = count
    state["model_idx"] = mi
    state["domain_idx"] = di
    state["lang_idx"] = li
    state["length_idx"] = ki
    with open(STATE, "w") as f:
        json.dump(state, f, indent=2)

    elapsed = time.time() - t0
    log(f"Chunk done: +{generated} entries in {elapsed:.0f}s ({generated/max(elapsed,1)*60:.0f}/min)")
    log(f"Total: {count}/{TARGET}")


if __name__ == "__main__":
    main()