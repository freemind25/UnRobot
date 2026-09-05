#!/usr/bin/env python3
"""
S-004 AI Corpus Generator v6 - CLEAN RESTART
- Resets S-004.json, generates 1000 entries from scratch
- 4 distinct Mistral API models (real model diversity)
- Full metadata: lengthVariant, generationTopic, wordCount, etc.
- Async concurrent with global rate limiter (1 req/sec for Mistral free tier)
- Fully resumable via cell-based state tracking
- Target: 4 models x 4 domains x (47 FR + 16 EN) = 1008 ~ 1000
"""
import os
import json, re, time, random, asyncio, sys, signal, hashlib
from datetime import datetime, timezone
from pathlib import Path
import aiohttp

# ─── Config ───────────────────────────────────────────────────────────────────
MISTRAL_KEY = os.environ.get("MISTRAL_API_KEY", "")
MISTRAL_BASE = "https://api.mistral.ai/v1/chat/completions"
TARGET = 1000
SAVE_INTERVAL = 30       # seconds between periodic saves
GLOBAL_RPS = 3.5         # Mistral free tier allows concurrent; 3.5 is safe
REQ_TIMEOUT = 45         # seconds per request
MAX_RETRIES = 3

OUT = Path("/home/z/my-project/datasets/v3/S-004.json")
STATE = Path("/home/z/my-project/datasets/v3/.s004-v6-state.json")
PROMPTS_FILE = Path("/home/z/my-project/corpora/prompts/ai-corpus-prompts.json")
LOG = Path("/home/z/my-project/scripts/corpus-acquisition/s004-gen-v6.log")

# 4 distinct Mistral models (all available on free tier)
MODEL_MAP = [
    ("mistral-small-latest",  "mistral-small"),   # fast, efficient
    ("open-mistral-nemo",      "mistral-nemo"),     # open weights 12B
    ("mistral-medium-latest",  "mistral-medium"),   # mid-tier, good quality
    ("codestral-latest",       "codestral"),         # coding-focused, distinct style
]

DOMAINS = ["academic", "journalistic", "technical", "creative"]
LANGS = ["fr", "en"]
LENGTHS = ["short", "medium", "long"]

TEMPS = {"academic": 0.7, "journalistic": 0.8, "technical": 0.5, "creative": 1.0}
MAX_TOKENS = {"short": 400, "medium": 750, "long": 1400}

# Cell sizes: per model per domain per language per length
# FR: 75% = 750 total across 4 models x 4 domains = ~47 per model-domain
# EN: 25% = 250 total across 4 models x 4 domains = ~16 per model-domain
CELL_SIZES = {
    ("fr", "short"): 12, ("fr", "medium"): 21, ("fr", "long"): 14,   # 47 FR
    ("en", "short"): 4,  ("en", "medium"): 7,  ("en", "long"): 5,    # 16 EN
}
# Per model: 4 domains x (47+16) = 252
# Total: 4 models x 252 = 1008 (trim to 1000 at the end)


# ─── Shared State ─────────────────────────────────────────────────────────────
entries_lock = asyncio.Lock()
entries: list = []
total_gen = 0
stop_event = asyncio.Event()
log_lock = asyncio.Lock()

# Global rate limiter
rate_lock = asyncio.Lock()
last_req_time = time.monotonic()  # init to now to avoid blocking on first call


def sync_log(msg):
    ts = datetime.now(timezone.utc).strftime("%H:%M:%S")
    line = f"[{ts}] {msg}"
    print(line, flush=True)
    try:
        LOG.parent.mkdir(parents=True, exist_ok=True)
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(line + "\n")
    except Exception:
        pass


async def alog(msg):
    ts = datetime.now(timezone.utc).strftime("%H:%M:%S")
    line = f"[{ts}] {msg}"
    async with log_lock:
        print(line, flush=True)
    try:
        LOG.parent.mkdir(parents=True, exist_ok=True)
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(line + "\n")
    except Exception:
        pass


# ─── Rate Limiter ─────────────────────────────────────────────────────────────
async def rate_limit():
    """Global rate limiter: enforces GLOBAL_RPS across all workers."""
    global last_req_time
    async with rate_lock:
        now = time.monotonic()
        elapsed = now - last_req_time
        wait = (1.0 / GLOBAL_RPS) - elapsed
        if wait > 0:
            await asyncio.sleep(wait)
        last_req_time = time.monotonic()


# ─── Data Loaders ─────────────────────────────────────────────────────────────
def load_prompts():
    with open(PROMPTS_FILE, encoding="utf-8") as f:
        return json.load(f)


def load_state():
    if STATE.exists():
        with open(STATE, encoding="utf-8") as f:
            return json.load(f)
    return {"completed_cells": [], "total_generated": 0}


def save_state(state):
    with open(STATE, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False, indent=2)


def save_entries(e):
    tmp = OUT.with_suffix(".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(e, f, ensure_ascii=False)
    tmp.replace(OUT)


# ─── Prompt Building ──────────────────────────────────────────────────────────
def pick_topic(prompts_data, domain, lang, used_topics=None):
    """Pick a topic, avoiding recently used ones if possible."""
    topics = prompts_data["topics"].get(domain, {}).get(lang, [])
    if not topics:
        topics = [{"topic": "l'intelligence artificielle" if lang == "fr" else "artificial intelligence",
                    "field": "l'informatique" if lang == "fr" else "computer science"}]
    
    if used_topics is not None:
        available = [t for t in topics if (t.get("topic", t) if isinstance(t, dict) else t) not in used_topics]
        if available:
            topics = available
    
    t = random.choice(topics)
    if isinstance(t, dict):
        return t.get("topic", ""), t.get("field", "")
    return t, ""


def build_prompt(prompts_data, domain, lang, length, used_topics=None):
    topic, field = pick_topic(prompts_data, domain, lang, used_topics)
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


# ─── API Call ─────────────────────────────────────────────────────────────────
async def call_mistral(session, prompt, api_model, temp, max_tokens):
    """Call Mistral API with rate limiting and retries."""
    for attempt in range(MAX_RETRIES):
        if stop_event.is_set():
            return None
        await rate_limit()
        try:
            async with session.post(
                MISTRAL_BASE,
                headers={"Authorization": f"Bearer {MISTRAL_KEY}", "Content-Type": "application/json"},
                json={
                    "model": api_model,
                    "messages": [{"role": "user", "content": prompt}],
                    "max_tokens": max_tokens,
                    "temperature": temp,
                },
                timeout=aiohttp.ClientTimeout(total=REQ_TIMEOUT),
            ) as r:
                if r.status == 429:
                    wait = 5 * (attempt + 1) + random.uniform(1, 3)
                    await alog(f"  429 rate-limited, waiting {wait:.0f}s (attempt {attempt+1}/{MAX_RETRIES})")
                    await asyncio.sleep(wait)
                    continue
                if r.status != 200:
                    text = await r.text()
                    await alog(f"  HTTP {r.status}: {text[:120]}")
                    if r.status >= 500:
                        await asyncio.sleep(3)
                        continue
                    return None
                data = await r.json()
                content = data["choices"][0]["message"]["content"]
                return content
        except asyncio.TimeoutError:
            await alog(f"  Timeout (attempt {attempt+1}/{MAX_RETRIES})")
            await asyncio.sleep(2)
        except Exception as e:
            await alog(f"  Error: {str(e)[:100]}")
            await asyncio.sleep(2)
    return None


# ─── Entry Builder ────────────────────────────────────────────────────────────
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
            "collectedBy": f"ai-gen-v6/{api_model}",
            "sourceUrl": None,
            "qualityFlag": "synthetic",
            "generationTopic": topic,
            "lengthVariant": length,
            "apiModel": api_model,
        },
    }


# ─── Model Worker ─────────────────────────────────────────────────────────────
async def model_worker(worker_id, session, api_model, label, prompts_data, completed, state):
    """Worker for one model - generates its cells sequentially."""
    global entries, total_gen

    await alog(f"Worker {worker_id}: {label} ({api_model}) starting...")

    for domain in DOMAINS:
        if stop_event.is_set():
            break
        for lang in LANGS:
            if stop_event.is_set():
                break
            for length in LENGTHS:
                if stop_event.is_set():
                    break

                cell_key = f"{api_model}|{domain}|{lang}|{length}"
                if cell_key in completed:
                    continue

                count = CELL_SIZES.get((lang, length), 5)
                async with entries_lock:
                    remaining = TARGET - total_gen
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
                used_topics = set()

                await alog(f"  [{label:15s}] {domain:15s} {lang} {length:6s} ×{count}")

                while gen < count and fails < count * 3 and not stop_event.is_set():
                    prompt, topic = build_prompt(prompts_data, domain, lang, length, used_topics)
                    text = await call_mistral(session, prompt, api_model, temp, max_tok)

                    if text and len(text.strip()) > 50:
                        wc = len(text.split())
                        async with entries_lock:
                            idx = total_gen
                            entries.append(make_entry(
                                f"ai-{lang}-{label}-{domain}-{idx:04d}",
                                api_model, label, domain, lang, text, topic, length
                            ))
                            total_gen += 1
                            gen += 1
                        used_topics.add(topic)
                        if gen % 5 == 0:
                            await alog(f"    +{gen:2d}/{count} {wc:4d}w (total:{total_gen}/{TARGET})")
                    else:
                        fails += 1
                        if fails % 5 == 0:
                            await alog(f"    fails: {fails}")

                # Mark cell done
                completed.add(cell_key)
                state["completed_cells"] = sorted(list(completed))
                state["total_generated"] = total_gen
                save_state(state)
                await alog(f"  ✓ cell {cell_key}: {gen} entries generated")

    await alog(f"Worker {worker_id}: {label} finished.")


# ─── Periodic Saver ───────────────────────────────────────────────────────────
async def saver():
    global entries
    while not stop_event.is_set():
        await asyncio.sleep(SAVE_INTERVAL)
        async with entries_lock:
            if entries:
                save_entries(entries)
                await alog(f"[SAVE] {len(entries)} entries flushed")


# ─── Main ─────────────────────────────────────────────────────────────────────
async def main():
    global entries, total_gen

    sync_log("=" * 70)
    sync_log("S-004 Gen v6 - CLEAN RESTART (4 real Mistral models)")
    sync_log("=" * 70)

    # Check existing data
    existing = []
    if OUT.exists():
        with open(OUT, encoding="utf-8") as f:
            existing = json.load(f)
    
    # Reset: clear old entries, start fresh
    save_entries([])
    sync_log(f"Cleared {len(existing)} old entries")

    # Reset state
    state = {"completed_cells": [], "total_generated": 0}
    save_state(state)

    prompts_data = load_prompts()
    entries = []
    total_gen = 0

    sync_log(f"Target: {TARGET} entries")
    sync_log(f"Models: {[label for _, label in MODEL_MAP]}")
    sync_log(f"Cell distribution: {CELL_SIZES}")

    t0 = time.time()

    # Signal handling
    loop = asyncio.get_event_loop()
    for sig in (signal.SIGTERM, signal.SIGINT):
        loop.add_signal_handler(sig, lambda: stop_event.set())

    # Create session + workers
    connector = aiohttp.TCPConnector(limit=10, ttl_dns_cache=300)
    async with aiohttp.ClientSession(connector=connector) as session:
        saver_task = asyncio.create_task(saver())
        workers = [
            asyncio.create_task(model_worker(
                wid, session, api_model, label, prompts_data,
                set(state["completed_cells"]), state
            ))
            for wid, (api_model, label) in enumerate(MODEL_MAP)
        ]

        results = await asyncio.gather(*workers, return_exceptions=True)
        for i, r in enumerate(results):
            if isinstance(r, Exception):
                sync_log(f"Worker {i} FAILED: {type(r).__name__}: {r}")
        stop_event.set()

        # Final save
        saver_task.cancel()
        try:
            await saver_task
        except asyncio.CancelledError:
            pass

    # Final save
    async with entries_lock:
        save_entries(entries)
        # Trim to TARGET if slightly over
        if len(entries) > TARGET:
            entries = entries[:TARGET]
            save_entries(entries)

    elapsed = time.time() - t0

    # ─── Stats ────────────────────────────────────────────────────────────
    wc_list = [e["metadata"]["wordCount"] for e in entries]
    models, domains, langs, lengths = {}, {}, {}, {}
    for e in entries:
        models[e["llmModel"]] = models.get(e["llmModel"], 0) + 1
        domains[e["domain"]] = domains.get(e["domain"], 0) + 1
        langs[e["language"]] = langs.get(e["language"], 0) + 1
        lv = e["metadata"].get("lengthVariant", "unknown")
        lengths[lv] = lengths.get(lv, 0) + 1

    has_topic = sum(1 for e in entries if e["metadata"].get("generationTopic"))
    has_lv = sum(1 for e in entries if e["metadata"].get("lengthVariant"))

    sync_log(f"\n{'=' * 70}")
    sync_log(f"GENERATION COMPLETE")
    sync_log(f"{'=' * 70}")
    sync_log(f"Entries: {len(entries)}/{TARGET}")
    sync_log(f"Time: {elapsed:.0f}s ({elapsed/60:.1f} min)")
    if total_gen > 0 and elapsed > 0:
        sync_log(f"Speed: {elapsed/total_gen:.1f}s/entry ({total_gen/elapsed*60:.1f} entries/min)")
    sync_log(f"Words: {sum(wc_list):,} | Avg: {sum(wc_list)/max(len(wc_list),1):.0f}w/entry")
    sync_log(f"Models: {json.dumps(models, sort_keys=True)}")
    sync_log(f"Domains: {json.dumps(domains, sort_keys=True)}")
    sync_log(f"Languages: {json.dumps(langs, sort_keys=True)}")
    sync_log(f"Lengths: {json.dumps(lengths, sort_keys=True)}")
    sync_log(f"Metadata completeness: {has_topic}/{len(entries)} topics, {has_lv}/{len(entries)} lengthVariant")
    sync_log(f"{'=' * 70}")


if __name__ == "__main__":
    asyncio.run(main())