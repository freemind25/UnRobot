#!/usr/bin/env python3
"""
S-004 AI Corpus Generator v7 - SIMPLE & ROBUST
- Based on tested async pattern
- 4 distinct Mistral models
- Full metadata on every entry
- Saves every 10 entries (atomic)
- Resumable via state file
"""
import os
import json, re, time, random, asyncio, signal
from datetime import datetime, timezone
from pathlib import Path
import aiohttp

# ─── Config ───────────────────────────────────────────────────────────────────
KEY = os.environ.get("MISTRAL_API_KEY", "")
URL = "https://api.mistral.ai/v1/chat/completions"
TARGET = 1000
SAVE_EVERY = 10

BASE = Path("/home/z/my-project")
OUT = BASE / "datasets/v3/S-004.json"
STATE = BASE / "datasets/v3/.s004-v7-state.json"
PROMPTS = BASE / "corpora/prompts/ai-corpus-prompts.json"
LOGFILE = BASE / "scripts/corpus-acquisition/s004-v7.log"

MODELS = [
    ("mistral-small-latest", "mistral-small"),
    ("open-mistral-nemo", "mistral-nemo"),
    ("mistral-medium-latest", "mistral-medium"),
    ("mistral-large-latest", "mistral-large"),
]

DOMAINS = ["academic", "journalistic", "technical", "creative"]
TEMPS = {"academic": 0.7, "journalistic": 0.8, "technical": 0.5, "creative": 1.0}
MAX_TOKENS = {"short": 400, "medium": 750, "long": 1400}

# 4 models x 4 domains x 6 cells = 96 cells
# FR: 12+21+14=47 per domain, EN: 4+7+5=16 per domain
# Per model: 4x(47+16) = 252. Total: 4x252 = 1008
CELL = {
    ("fr", "short"): 12, ("fr", "medium"): 21, ("fr", "long"): 14,
    ("en", "short"): 4,  ("en", "medium"): 7,  ("en", "long"): 5,
}

# ─── Shared State ─────────────────────────────────────────────────────────────
stop = asyncio.Event()
entries = []
lock = asyncio.Lock()
count = 0


def log(msg):
    ts = datetime.now(timezone.utc).strftime("%H:%M:%S")
    line = f"[{ts}] {msg}"
    print(line, flush=True)
    try:
        with open(LOGFILE, "a") as f:
            f.write(line + "\n")
    except:
        pass


def save():
    tmp = OUT.with_suffix(".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False)
    tmp.replace(OUT)


def save_state(state):
    with open(STATE, "w") as f:
        json.dump(state, f, indent=2)


async def api_call(session, model, prompt, temp, max_tok):
    """Single API call with basic retry."""
    for attempt in range(3):
        if stop.is_set():
            return None
        try:
            async with session.post(
                URL,
                headers={"Authorization": f"Bearer {KEY}", "Content-Type": "application/json"},
                json={"model": model, "messages": [{"role": "user", "content": prompt}],
                      "max_tokens": max_tok, "temperature": temp},
                timeout=aiohttp.ClientTimeout(total=45),
            ) as r:
                if r.status == 429:
                    log(f"  429, wait {5*(attempt+1)}s")
                    await asyncio.sleep(5 * (attempt + 1))
                    continue
                if r.status != 200:
                    log(f"  HTTP {r.status}")
                    return None
                data = await r.json()
                return data["choices"][0]["message"]["content"]
        except Exception as e:
            log(f"  err: {str(e)[:80]}")
            await asyncio.sleep(2)
    return None


def get_prompt(pd, domain, lang, length):
    topics = pd["topics"].get(domain, {}).get(lang, [])
    if not topics:
        topics = [{"topic": "l'IA" if lang == "fr" else "AI",
                    "field": "informatique" if lang == "fr" else "CS"}]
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
        templates = [f"Écris un texte sur {{topic}}." if lang == "fr" else f"Write about {{topic}}."]
    
    tmpl = random.choice(templates)
    try:
        return tmpl.format(topic=topic, field=field), topic
    except KeyError:
        return tmpl.format(topic=topic), topic


async def worker(wid, session, api_model, label, pd, done_cells, state):
    global count
    log(f"W{wid} {label} start")

    for domain in DOMAINS:
        if stop.is_set():
            break
        for lang in ["fr", "en"]:
            if stop.is_set():
                break
            for length in ["short", "medium", "long"]:
                if stop.is_set():
                    break

                ckey = f"{api_model}|{domain}|{lang}|{length}"
                if ckey in done_cells:
                    continue

                need = CELL.get((lang, length), 5)
                async with lock:
                    rem = TARGET - count
                if rem <= 0:
                    stop.set()
                    return
                need = min(need, rem)

                temp = TEMPS[domain]
                mtok = MAX_TOKENS[length]
                gen, fails = 0, 0

                while gen < need and fails < need * 3 and not stop.is_set():
                    prompt, topic = get_prompt(pd, domain, lang, length)
                    text = await api_call(session, api_model, prompt, temp, mtok)

                    if text and len(text.strip()) > 50:
                        wc = len(text.split())
                        sc = len([s for s in re.split(r'[.!?]+', text) if s.strip()])
                        async with lock:
                            idx = count
                            entries.append({
                                "id": f"ai-{lang}-{label}-{domain}-{idx:04d}",
                                "corpusId": "S-004", "source": "ai",
                                "domain": domain, "language": lang,
                                "llmModel": label, "humanizer": None,
                                "text": text.strip(),
                                "metadata": {
                                    "wordCount": wc, "sentenceCount": sc,
                                    "charCount": len(text),
                                    "collectedAt": datetime.now(timezone.utc).isoformat(),
                                    "collectedBy": f"ai-gen-v7/{api_model}",
                                    "sourceUrl": None, "qualityFlag": "synthetic",
                                    "generationTopic": topic,
                                    "lengthVariant": length,
                                    "apiModel": api_model,
                                },
                            })
                            count += 1
                            gen += 1
                            if count % SAVE_EVERY == 0:
                                save()
                        if gen % 10 == 0:
                            log(f"  W{wid} {label} {domain} {lang} {length} +{gen}/{need} ({count}/{TARGET})")
                    else:
                        fails += 1
                    await asyncio.sleep(0.15)  # small delay between requests

                done_cells.add(ckey)
                state["cells"] = sorted(done_cells)
                state["count"] = count
                save_state(state)
                log(f"  W{wid} ✓ {label} {domain} {lang} {length}: {gen}")

    log(f"W{wid} {label} done")


async def main():
    global count, entries

    log("=" * 60)
    log("S-004 v7 START")
    log("=" * 60)

    # Load or reset
    if STATE.exists():
        state = json.load(open(STATE))
        done = set(state.get("cells", []))
        count = state.get("count", 0)
        if OUT.exists():
            entries = json.load(open(OUT))
        else:
            entries = []
    else:
        state = {"cells": [], "count": 0}
        done = set()
        count = 0
        entries = []
        save()

    log(f"Resuming: {count}/{TARGET} entries, {len(done)}/96 cells done")

    pd = json.load(open(PROMPTS, encoding="utf-8"))
    t0 = time.time()

    loop = asyncio.get_event_loop()
    for sig in (signal.SIGTERM, signal.SIGINT):
        loop.add_signal_handler(sig, lambda: (stop.set(), log("SIG received")))

    connector = aiohttp.TCPConnector(limit=10, ttl_dns_cache=300)
    async with aiohttp.ClientSession(connector=connector) as session:
        tasks = [
            asyncio.create_task(worker(i, session, m, l, pd, done, state))
            for i, (m, l) in enumerate(MODELS)
        ]
        results = await asyncio.gather(*tasks, return_exceptions=True)
        for i, r in enumerate(results):
            if isinstance(r, Exception):
                log(f"W{i} CRASH: {type(r).__name__}: {r}")

    save()
    if len(entries) > TARGET:
        entries = entries[:TARGET]
        save()

    elapsed = time.time() - t0
    wc = [e["metadata"]["wordCount"] for e in entries]
    ms = {}
    for e in entries:
        ms[e["llmModel"]] = ms.get(e["llmModel"], 0) + 1
    ds = {}
    for e in entries:
        ds[e["domain"]] = ds.get(e["domain"], 0) + 1
    ls = {}
    for e in entries:
        ls[e["language"]] = ls.get(e["language"], 0) + 1

    log(f"\nDONE: {len(entries)}/{TARGET} in {elapsed:.0f}s ({elapsed/60:.1f}min)")
    if count > 0:
        log(f"Speed: {elapsed/count:.1f}s/entry")
    log(f"Words: {sum(wc):,} avg:{sum(wc)/max(len(wc),1):.0f}")
    log(f"Models: {ms}")
    log(f"Domains: {ds}")
    log(f"Langs: {ls}")
    log("=" * 60)


if __name__ == "__main__":
    asyncio.run(main())