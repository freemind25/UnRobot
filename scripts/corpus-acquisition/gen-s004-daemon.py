#!/usr/bin/env python3
"""
S-004 Daemon Generator - Properly daemonizes via double-fork.
Usage: python3 gen-s004-daemon.py start   # launches in background
       python3 gen-s004-daemon.py status  # shows progress
       python3 gen-s004-daemon.py stop    # kills daemon
"""
import os
import json, re, time, random, os, sys, signal
from datetime import datetime, timezone
from pathlib import Path
import urllib.request

# ─── Config ───────────────────────────────────────────────────────────────────
KEY = os.environ.get("MISTRAL_API_KEY", "")
URL = "https://api.mistral.ai/v1/chat/completions"
TARGET = 1000

BASE = Path("/home/z/my-project")
OUT = BASE / "datasets/v3/S-004.json"
STATE = BASE / "datasets/v3/.s004-daemon-state.json"
PIDFILE = BASE / "datasets/v3/.s004-daemon.pid"
PROMPTS = BASE / "corpora/prompts/ai-corpus-prompts.json"
LOGFILE = BASE / "scripts/corpus-acquisition/s004-daemon.log"

MODELS = [
    ("mistral-small-latest", "mistral-small"),
    ("open-mistral-nemo", "mistral-nemo"),
    ("mistral-medium-latest", "mistral-medium"),
    ("mistral-large-latest", "mistral-large"),
]
DOMAINS = ["academic", "journalistic", "technical", "creative"]
TEMPS = {"academic": 0.7, "journalistic": 0.8, "technical": 0.5, "creative": 1.0}
MAX_TOKENS = {"short": 400, "medium": 750, "long": 1400}

# Per model: FR(12+21+14)=47 + EN(4+7+5)=16 = 63 per domain, 252 per model
CELL = {
    ("fr", "short"): 12, ("fr", "medium"): 21, ("fr", "long"): 14,
    ("en", "short"): 4,  ("en", "medium"): 7,  ("en", "long"): 5,
}

running = True


def log(msg):
    ts = datetime.now(timezone.utc).strftime("%H:%M:%S")
    line = f"[{ts}] {msg}\n"
    try:
        with open(LOGFILE, "a") as f:
            f.write(line)
    except:
        pass


def save_entries(entries):
    tmp = OUT.with_suffix(".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False)
    tmp.replace(OUT)


def save_state(state):
    with open(STATE, "w") as f:
        json.dump(state, f, indent=2)


def api_call(model, prompt, temp, max_tok):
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
        if not running:
            return None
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
        templates = ["Écris sur {topic}." if lang == "fr" else "Write about {topic}."]
    tmpl = random.choice(templates)
    try:
        return tmpl.format(topic=topic, field=field), topic
    except KeyError:
        return tmpl.format(topic=topic), topic


def generate():
    global running

    # Load state
    if STATE.exists():
        state = json.load(open(STATE))
    else:
        state = {
            "cells_done": [],
            "model_i": 0, "domain_i": 0, "lang_i": 0, "length_i": 0,
            "cell_gen": 0, "count": 0,
        }

    if OUT.exists() and OUT.stat().st_size > 5:
        entries = json.load(open(OUT))
    else:
        entries = []

    count = len(entries)
    log(f"Starting: {count}/{TARGET} entries")

    if count >= TARGET:
        log("TARGET REACHED")
        return

    pd = json.load(open(PROMPTS, encoding="utf-8"))

    mi = state.get("model_i", 0)
    di = state.get("domain_i", 0)
    li = state.get("lang_i", 0)
    ki = state.get("length_i", 0)
    cell_gen = state.get("cell_gen", 0)

    # Build queue of all cells
    all_cells = []
    for m_idx, (api_m, label) in enumerate(MODELS):
        for d_idx, domain in enumerate(DOMAINS):
            for l_idx, lang in enumerate(["fr", "en"]):
                for k_idx, length in enumerate(["short", "medium", "long"]):
                    ckey = f"{api_m}|{domain}|{lang}|{length}"
                    need = CELL.get((lang, length), 5)
                    all_cells.append((ckey, api_m, label, domain, lang, length, need))

    done_set = set(state.get("cells_done", []))
    fails_total = 0

    # Find starting position
    cell_idx = 0
    for i, (ckey, *_) in enumerate(all_cells):
        if ckey not in done_set:
            cell_idx = i
            break
    else:
        log("ALL CELLS DONE")
        return

    # Process cells
    while cell_idx < len(all_cells) and count < TARGET and running:
        ckey, api_model, label, domain, lang, length, need = all_cells[cell_idx]

        if ckey in done_set:
            cell_idx += 1
            continue

        temp = TEMPS[domain]
        mtok = MAX_TOKENS[length]
        gen = 0
        cell_fails = 0

        while gen < need and cell_fails < need * 3 and count < TARGET and running:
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
                        "collectedBy": f"ai-gen-daemon/{api_model}",
                        "sourceUrl": None, "qualityFlag": "synthetic",
                        "generationTopic": topic,
                        "lengthVariant": length,
                        "apiModel": api_model,
                    },
                }
                entries.append(entry)
                count += 1
                gen += 1
                fails_total = 0

                if gen % 5 == 0 or count % 20 == 0:
                    log(f"  {label:15s} {domain:12s} {lang} {length:6s} +{gen}/{need} (total:{count})")

                # Save periodically
                if count % 20 == 0:
                    save_entries(entries)
            else:
                cell_fails += 1
                fails_total += 1

            if fails_total > 20:
                log(f"Too many failures, stopping")
                running = False
                break

            time.sleep(0.15)

        # Cell done
        done_set.add(ckey)
        state["cells_done"] = sorted(done_set)
        state["count"] = count
        save_state(state)
        save_entries(entries)
        log(f"Cell done: {ckey} ({gen} entries) | {count}/{TARGET}")

        cell_idx += 1

    # Final save
    save_entries(entries)
    log(f"FINISHED: {count}/{TARGET} entries")


def daemonize():
    """Double-fork to properly daemonize."""
    # First fork
    pid = os.fork()
    if pid > 0:
        # Parent waits briefly for child to start
        time.sleep(0.5)
        sys.exit(0)

    # Create new session
    os.setsid()

    # Second fork
    pid = os.fork()
    if pid > 0:
        sys.exit(0)

    # Redirect stdio
    sys.stdin.close()
    sys.stdout.close()
    sys.stderr.close()

    # Write PID
    with open(PIDFILE, "w") as f:
        f.write(str(os.getpid()))

    # Signal handler
    def handle_sig(signum, frame):
        global running
        running = False
        log(f"Signal {signum} received, shutting down...")

    signal.signal(signal.SIGTERM, handle_sig)
    signal.signal(signal.SIGINT, handle_sig)

    # Run generation
    try:
        generate()
    except Exception as e:
        log(f"FATAL: {type(e).__name__}: {e}")
        import traceback
        try:
            with open(LOGFILE, "a") as f:
                traceback.print_exc(file=f)
        except:
            pass
    finally:
        # Clean up PID file
        try:
            os.unlink(PIDFILE)
        except:
            pass
        log("Daemon exited")


def cmd_start():
    if PIDFILE.exists():
        pid = int(PIDFILE.read_text().strip())
        try:
            os.kill(pid, 0)
            print(f"Already running (PID {pid})")
            return
        except:
            PIDFILE.unlink()

    # Reset for clean start
    save_entries([])
    if STATE.exists():
        STATE.unlink()
    log("=== DAEMON START ===")
    print("Starting S-004 daemon...")
    daemonize()
    print("Daemon launched. Use 'status' to check progress.")


def cmd_status():
    if PIDFILE.exists():
        pid = int(PIDFILE.read_text().strip())
        try:
            os.kill(pid, 0)
            alive = True
        except:
            alive = False
    else:
        pid = None
        alive = False

    entries = 0
    if OUT.exists():
        try:
            d = json.load(open(OUT))
            entries = len(d)
            if d:
                ms = {}
                for e in d:
                    ms[e["llmModel"]] = ms.get(e["llmModel"], 0) + 1
                print(f"Entries: {entries}/{TARGET}")
                print(f"Models: {ms}")
            else:
                print(f"Entries: {entries}/{TARGET}")
        except:
            print(f"Entries: (error reading file)")

    if STATE.exists():
        s = json.load(open(STATE))
        print(f"Cells: {len(s.get('cells_done', []))}/96 done")

    print(f"PID: {pid} ({'alive' if alive else 'dead'})")

    if LOGFILE.exists():
        lines = LOGFILE.read_text().strip().split("\n")
        print(f"Log: {len(lines)} lines, last:")
        for l in lines[-5:]:
            print(f"  {l}")


def cmd_stop():
    if PIDFILE.exists():
        pid = int(PIDFILE.read_text().strip())
        try:
            os.kill(pid, signal.SIGTERM)
            print(f"Sent SIGTERM to {pid}")
        except:
            print(f"Process {pid} not found")
    else:
        print("No PID file found")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "start"
    if cmd == "start":
        cmd_start()
    elif cmd == "status":
        cmd_status()
    elif cmd == "stop":
        cmd_stop()
    else:
        print(f"Usage: {sys.argv[0]} [start|status|stop]")