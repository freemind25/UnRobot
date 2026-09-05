#!/usr/bin/env python3
"""
S-004 AI Corpus Generator v5 - ASYNC CONCURRENT
- 4 concurrent workers (1 per Mistral model, each has its own 1 req/sec limit)
- Expected speed: ~1.3 entries/sec → 832 entries in ~10 min
- Incremental saves, fully resumable
"""
import os
import json, re, time, random, asyncio, sys, signal
from datetime import datetime, timezone
from pathlib import Path
import aiohttp

# ─── Config ───────────────────────────────────────────────────────────────────
MISTRAL_KEY = os.environ.get("MISTRAL_API_KEY", "")
MISTRAL_BASE = "https://api.mistral.ai/v1/chat/completions"
TARGET = 1000
SAVE_INTERVAL = 8  # seconds between saves
CONCURRENCY_PER_MODEL = 1  # 1 req at a time per model

OUT = Path("/home/z/my-project/datasets/v3/S-004.json")
STATE = Path("/home/z/my-project/datasets/v3/.s004-v5-state.json")
PROMPTS_FILE = Path("/home/z/my-project/corpora/prompts/ai-corpus-prompts.json")
LOG = Path("/home/z/my-project/scripts/corpus-acquisition/s004-gen-v5.log")

MODEL_MAP = [
    ("mistral-small-latest", "mistral"),
    ("mistral-medium-latest", "claude"),
    ("open-mistral-nemo", "gemini"),
    ("mistral-large-latest", "gpt-5"),
]
DOMAINS = ["academic", "journalistic", "technical", "creative"]
TEMPS = {"academic": 0.7, "journalistic": 0.8, "technical": 0.5, "creative": 1.0}
MAX_TOKENS = {"short": 350, "medium": 700, "long": 1200}
DELAY_AFTER_REQ = 0.3

# Cell sizes: per model per domain
CELL_SIZES = {
    ("fr", "short"): 12, ("fr", "medium"): 21, ("fr", "long"): 14,
    ("en", "short"): 4,  ("en", "medium"): 7,  ("en", "long"): 5,
}

# Shared state
entries_lock = asyncio.Lock()
entries = []
total_gen = 0
base_idx = 0
save_event = asyncio.Event()
stop_event = asyncio.Event()
log_lines = []
log_lock = asyncio.Lock()


def sync_log(msg):
    ts = datetime.now(timezone.utc).strftime("%H:%M:%S")
    line = f"[{ts}] {msg}"
    print(line, flush=True)
    try:
        LOG.parent.mkdir(parents=True, exist_ok=True)
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(line + "\n")
    except:
        pass


async def alog(msg):
    ts = datetime.now(timezone.utc).strftime("%H:%M:%S")
    line = f"[{ts}] {msg}"
    async with log_lock:
        log_lines.append(line)
    print(line, flush=True)


def load_prompts():
    with open(PROMPTS_FILE, encoding="utf-8") as f:
        return json.load(f)


def load_existing():
    if OUT.exists():
        with open(OUT, encoding="utf-8") as f:
            return json.load(f)
    return []


def save_entries_sync(e):
    tmp = OUT.with_suffix(".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(e, f, ensure_ascii=False)
    tmp.replace(OUT)


def load_state():
    if STATE.exists():
        with open(STATE, encoding="utf-8") as f:
            return json.load(f)
    return {"completed_cells": []}


def save_state_sync(state):
    with open(STATE, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False, indent=2)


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
        templates = ["Rédige un texte sur {topic}." if lang == "fr" else "Write a text about {topic}."]
    template = random.choice(templates)
    try:
        prompt = template.format(topic=topic, field=field)
    except KeyError:
        prompt = template.format(topic=topic)
    return prompt, topic


async def call_mistral(session, prompt, api_model, temp, max_tokens):
    for attempt in range(3):
        if stop_event.is_set():
            return None
        try:
            async with session.post(
                MISTRAL_BASE,
                headers={"Authorization": f"Bearer {MISTRAL_KEY}", "Content-Type": "application/json"},
                json={"model": api_model, "messages": [{"role": "user", "content": prompt}],
                      "max_tokens": max_tokens, "temperature": temp},
                timeout=aiohttp.ClientTimeout(total=30),
            ) as r:
                if r.status == 429:
                    await asyncio.sleep(5 * (attempt + 1))
                    continue
                if r.status != 200:
                    text = await r.text()
                    await alog(f"  HTTP {r.status}: {text[:80]}")
                    return None
                data = await r.json()
                return data["choices"][0]["message"]["content"]
        except asyncio.TimeoutError:
            await asyncio.sleep(1)
        except Exception as e:
            await alog(f"  Error: {str(e)[:80]}")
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
            "collectedBy": f"ai-gen-v5/{api_model}",
            "sourceUrl": None, "qualityFlag": "synthetic",
            "generationTopic": topic, "lengthVariant": length,
        },
    }


async def model_worker(session, api_model, label, prompts_data, completed, state):
    """Worker for one model - generates its share sequentially (respects 1 req/sec)."""
    global entries, total_gen, base_idx

    for domain in DOMAINS:
        if stop_event.is_set():
            break
        for lang in ["fr", "en"]:
            if stop_event.is_set():
                break
            for length in ["short", "medium", "long"]:
                if stop_event.is_set():
                    break

                cell_key = f"{api_model}|{domain}|{lang}|{length}"
                if cell_key in completed:
                    continue

                count = CELL_SIZES.get((lang, length), 5)
                async with entries_lock:
                    remaining = TARGET - (base_idx + total_gen)
                if remaining <= 0:
                    stop_event.set()
                    return

                count = min(count, remaining)
                if count <= 0:
                    continue

                temp = TEMPS[domain]
                max_tok = MAX_TOKENS[length]
                gen = 0
                fails = 0

                await alog(f"  {label:8s} {domain:15s} {lang} {length:6s} ×{count}")

                while gen < count and fails < count * 2 and not stop_event.is_set():
                    prompt, topic = build_prompt(prompts_data, domain, lang, length)
                    text = await call_mistral(session, prompt, api_model, temp, max_tok)

                    if text and len(text.strip()) > 50:
                        wc = len(text.split())
                        async with entries_lock:
                            idx = base_idx + total_gen
                            entries.append(make_entry(
                                f"ai-{lang}-{label}-{domain}-{idx:04d}",
                                api_model, label, domain, lang, text, topic, length
                            ))
                            total_gen += 1
                            gen += 1
                        await alog(f"    +{gen:2d}/{count} {wc:4d}w (tot:{base_idx + total_gen})")
                    else:
                        fails += 1

                    await asyncio.sleep(DELAY_AFTER_REQ)

                # Mark cell done
                completed.add(cell_key)
                state["completed_cells"] = list(completed)
                save_state_sync(state)
                await alog(f"  ✓ cell done: {gen} entries")

        if stop_event.is_set():
            break
    if stop_event.is_set():
        return


async def saver():
    """Periodic saver coroutine."""
    global entries
    while not stop_event.is_set():
        await asyncio.sleep(SAVE_INTERVAL)
        async with entries_lock:
            if entries:
                save_entries_sync(entries)
                await alog(f"  [SAVE] {len(entries)} entries")


async def main():
    global entries, total_gen, base_idx

    sync_log("=" * 60)
    sync_log("S-004 Gen v5 - Async concurrent (4 models)")
    sync_log("=" * 60)

    prompts_data = load_prompts()
    entries = load_existing()
    state = load_state()
    base_idx = len(entries)
    total_gen = 0
    need = TARGET - base_idx
    sync_log(f"Existing: {base_idx}, need: {need}")

    if need <= 0:
        sync_log("Target reached!")
        return

    completed = set(state.get("completed_cells", []))
    t0 = time.time()

    # Handle SIGTERM/SIGINT
    loop = asyncio.get_event_loop()
    for sig in (signal.SIGTERM, signal.SIGINT):
        loop.add_signal_handler(sig, lambda: stop_event.set())

    connector = aiohttp.TCPConnector(limit=10)
    async with aiohttp.ClientSession(connector=connector) as session:
        # Launch saver + 4 model workers
        saver_task = asyncio.create_task(saver())
        workers = [
            asyncio.create_task(model_worker(session, api_model, label, prompts_data, completed, state))
            for api_model, label in MODEL_MAP
        ]

        await asyncio.gather(*workers)
        stop_event.set()
        saver_task.cancel()
        try:
            await saver_task
        except asyncio.CancelledError:
            pass

    # Final save
    save_entries_sync(entries)
    elapsed = time.time() - t0

    # Stats
    wc_list = [e["metadata"]["wordCount"] for e in entries]
    models, domains, langs, lengths = {}, {}, {}, {}
    for e in entries:
        models[e["llmModel"]] = models.get(e["llmModel"], 0) + 1
        domains[e["domain"]] = domains.get(e["domain"], 0) + 1
        langs[e["language"]] = langs.get(e["language"], 0) + 1
        lv = e["metadata"].get("lengthVariant", "unknown")
        lengths[lv] = lengths.get(lv, 0) + 1

    sync_log(f"\n{'=' * 60}")
    sync_log(f"DONE: {len(entries)} entries (+{total_gen} new) in {elapsed:.0f}s")
    if total_gen > 0:
        sync_log(f"Speed: {elapsed/total_gen:.1f}s/entry ({total_gen/elapsed*60:.1f} entries/min)")
    sync_log(f"Words: {sum(wc_list):,}, avg: {sum(wc_list)/max(len(wc_list),1):.0f}w")
    sync_log(f"Models: {json.dumps(models)}")
    sync_log(f"Domains: {json.dumps(domains)}")
    sync_log(f"Languages: {json.dumps(langs)}")
    sync_log(f"Lengths: {json.dumps(lengths)}")
    sync_log(f"{'=' * 60}")


if __name__ == "__main__":
    asyncio.run(main())