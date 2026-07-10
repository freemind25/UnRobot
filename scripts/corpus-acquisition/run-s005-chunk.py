#!/usr/bin/env python3
"""S-005 Humanization Pipeline v3 — chunked, resume-safe, sync.
Usage: python3 run-s005-chunk.py CHUNK_NUM
Each chunk processes 25 samples. 12 chunks = 300 total.
"""
import json, hashlib, re, sys, os, time, random
from datetime import datetime, timezone
from pathlib import Path
from collections import Counter

BASE = Path("/home/z/my-project/datasets/v3")
STATE_FILE = BASE / ".s005-state.json"
API_KEY = os.environ.get("MISTRAL_API_KEY", "***CLE-API-PURGEE***")
MODELS = ["mistral-small-latest", "open-mistral-nemo", "mistral-medium-latest", "codestral-latest"]
RATE = 0.30
BATCH = 15

HUMANIZE_PROMPTS = {
    "quillbot": {
        "fr": "Rephrase le texte suivant de manière naturelle et fluide, en conservant le sens mais en modifiant la structure des phrases et le vocabulaire. Le résultat doit sembler écrit par un humain. Ne commente pas, donne uniquement le texte rephrasé.\n\nTexte original:\n{original_text}\n\nTexte rephrasé:",
        "en": "Rephrase the following text naturally and fluently, preserving the meaning but modifying sentence structure and vocabulary. The result should sound human-written. Do not comment, only provide the rephrased text.\n\nOriginal text:\n{original_text}\n\nRephrased text:"
    },
    "quillbot-fluency": {
        "fr": "Améliore la fluidité du texte suivant en le réécrivant avec des phrases plus naturelles et variées. Garde le même sens et le même niveau de langage. Ne commente pas.\n\nTexte:\n{original_text}\n\nTexte amélioré:",
        "en": "Improve the fluency of the following text by rewriting it with more natural and varied sentences. Keep the same meaning and register. Do not comment.\n\nText:\n{original_text}\n\nImproved text:"
    },
    "undetectable-ai": {
        "fr": "Réécris le texte suivant pour qu'il ne ressemble pas à du texte généré par une IA. Utilise des formulations plus informelles, des variations de longueur de phrases, et un style personnel. Ajoute des imperfections subtiles typiques de l'écriture humaine. Ne commente pas.\n\nTexte:\n{original_text}\n\nTexte réécrit:",
        "en": "Rewrite the following text so it doesn't look like AI-generated text. Use more informal phrasing, vary sentence lengths, and add a personal style. Include subtle imperfections typical of human writing. Do not comment.\n\nText:\n{original_text}\n\nRewritten text:"
    },
    "prompt-rephrase": {
        "fr": "Reformule ce texte avec tes propres mots, en changeant l'ordre des idées et en utilisant un vocabulaire différent. Écris comme si tu expliquais la même chose à un ami. Ne commente pas, donne uniquement le texte reformulé.\n\nTexte:\n{original_text}\n\nReformulation:",
        "en": "Reformulate this text in your own words, changing the order of ideas and using different vocabulary. Write as if you were explaining the same thing to a friend. Do not comment, only provide the reformulated text.\n\nText:\n{original_text}\n\nReformulated text:"
    }
}

STRATEGY_DIST = {"quillbot": 100, "quillbot-fluency": 50, "undetectable-ai": 100, "prompt-rephrase": 50}


def load_s004():
    with open(BASE / "S-004.json") as f:
        return json.load(f)


def load_state():
    if STATE_FILE.exists():
        with open(STATE_FILE) as f:
            return json.load(f)
    return {"completed_ids": [], "results": []}


def save_state(state):
    with open(STATE_FILE, "w") as f:
        json.dump(state, f, ensure_ascii=False, indent=2)


def select_all_samples(s004, count=300):
    """Select balanced samples from S-004."""
    by_model = {}
    for e in s004:
        m = e.get("metadata", {}).get("llmModel", e.get("llmModel", "unknown"))
        if m in ("mistral-large-latest", "unknown"):
            m = "mistral-small-latest"
        by_model.setdefault(m, []).append(e)

    selected = []
    per_model = count // max(len(by_model), 1)
    for model, entries in sorted(by_model.items()):
        random.shuffle(entries)
        selected.extend(entries[:per_model])

    random.shuffle(selected)
    return selected[:count]


def assign_strategies(samples):
    sl = []
    for s, c in STRATEGY_DIST.items():
        sl.extend([s] * c)
    random.shuffle(sl)
    return [(samples[i], sl[i] if i < len(sl) else random.choice(list(STRATEGY_DIST))) for i in range(len(samples))]


def humanize_one(client, sample, strategy):
    parent_id = sample["id"]
    lang = sample["language"]
    text = sample["text"]
    orig_wc = len(text.split())

    orig_model = sample.get("metadata", {}).get("llmModel", "unknown")
    if orig_model in ("mistral-large-latest", "unknown"):
        orig_model = "mistral-small-latest"

    avail = [m for m in MODELS if m != orig_model]
    if not avail:
        avail = MODELS
    model = random.choice(avail)

    # Truncate input to 200 words for faster API response
    words = text.split()
    input_text = " ".join(words[:200]) if len(words) > 200 else text
    prompt = HUMANIZE_PROMPTS[strategy][lang].format(original_text=input_text)

    try:
        resp = client.chat.complete(
            model=model,
            messages=[{"role": "user", "content": prompt}],
            max_tokens=max(int(orig_wc * 1.5), 400),
            temperature=0.8 + random.random() * 0.2
        )
        result = resp.choices[0].message.content.strip()
        if len(result) < 50:
            return None

        new_wc = len(result.split())
        return {
            "id": "human-XXXX",
            "corpusId": "S-005",
            "source": "humanized",
            "domain": sample["domain"],
            "language": lang,
            "llmModel": orig_model,
            "humanizer": strategy,
            "text": result,
            "metadata": {
                "wordCount": new_wc,
                "sentenceCount": len([s for s in re.split(r'[.!?]+', result) if s.strip()]),
                "charCount": len(result),
                "collectedAt": datetime.now(timezone.utc).isoformat(),
                "collectedBy": "s005-pipeline-v3",
                "sourceUrl": None,
                "qualityFlag": "synthetic",
                "parentEntryId": parent_id,
                "humanizationLevel": strategy,
                "wordCountDelta": new_wc - orig_wc,
                "humanizerModel": model,
            }
        }
    except Exception as e:
        print(f"  [ERR] {parent_id}: {e}", flush=True)
        return None


def save_s005(entries):
    seen = set()
    deduped = []
    for e in entries:
        h = hashlib.md5(e["text"][:200].encode()).hexdigest()
        if h not in seen:
            seen.add(h)
            deduped.append(e)

    for i, e in enumerate(deduped):
        e["id"] = f"human-{e['language']}-{e['humanizer']}-{i:04d}"
        e["corpusId"] = "S-005"

    with open(BASE / "S-005.json", "w", encoding="utf-8") as f:
        json.dump(deduped, f, ensure_ascii=False, indent=2)

    # Stats
    total_words = sum(e["metadata"]["wordCount"] for e in deduped)
    lang_d = Counter(e["language"] for e in deduped)
    dom_d = Counter(e["domain"] for e in deduped)
    strat_d = Counter(e["humanizer"] for e in deduped)
    model_d = Counter(e["llmModel"] for e in deduped)

    manifest = {
        "corpusId": "S-005", "name": "Corpus Humanisé",
        "description": "AI text humanized via Mistral API prompt engineering",
        "version": "3.0.0", "language": list(lang_d.keys()),
        "targetSize": 300, "currentSize": len(deduped),
        "stats": {
            "totalWords": total_words,
            "avgWordCount": total_words / len(deduped) if deduped else 0,
            "domainDistribution": dict(dom_d),
            "languageDistribution": dict(lang_d),
            "humanizerDistribution": dict(strat_d),
            "modelDistribution": dict(model_d),
        },
        "lastUpdated": datetime.now(timezone.utc).isoformat(),
    }
    with open(BASE / "S-005-manifest.json", "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)

    return len(deduped)


def main():
    chunk = int(sys.argv[1]) if len(sys.argv) > 1 else 0

    state = load_state()
    existing_results = state.get("results", [])

    if len(existing_results) >= 300:
        print(f"DONE: already have {len(existing_results)}", flush=True)
        return

    s004 = load_s004()
    completed_ids = set(state.get("completed_ids", []))

    # Select all 300 samples once, deterministically
    random.seed(42)  # reproducible selection
    all_samples = select_all_samples(s004, 300)
    all_assignments = assign_strategies(all_samples)
    random.seed()  # reset for randomization

    # Filter out completed
    remaining = [(s, st) for s, st in all_assignments if s["id"] not in completed_ids]
    need = 300 - len(existing_results)

    if need <= 0:
        print(f"DONE: {len(existing_results)}", flush=True)
        return

    # Get this chunk's work
    chunk_start = chunk * BATCH
    chunk_end = min(chunk_start + BATCH, len(remaining))
    if chunk_start >= len(remaining):
        print(f"Chunk {chunk}: nothing to do (remaining={len(remaining)})", flush=True)
        return

    work = remaining[chunk_start:chunk_end]
    print(f"Chunk {chunk}: processing {len(work)} samples (total results so far: {len(existing_results)})", flush=True)

    from mistralai.client import Mistral
    client = Mistral(api_key=API_KEY)

    new_results = []
    last_req = 0.0
    errors = 0
    t0 = time.time()

    for sample, strategy in work:
        elapsed = time.monotonic() - last_req
        if elapsed < RATE:
            time.sleep(RATE - elapsed)

        result = humanize_one(client, sample, strategy)
        last_req = time.monotonic()

        if result and isinstance(result, dict):
            new_results.append(result)

        if len(new_results) % 10 == 0:
            print(f"  [{len(new_results)}/{len(work)}] errors={errors} t={time.time()-t0:.0f}s", flush=True)

    # Update state
    all_results = existing_results + new_results
    completed_ids.update(r["metadata"]["parentEntryId"] for r in new_results)
    state["results"] = all_results
    state["completed_ids"] = list(completed_ids)
    save_state(state)

    # Save S-005.json
    count = save_s005(all_results)

    print(f"Chunk {chunk} DONE: +{len(new_results)} = {count}/300 in {time.time()-t0:.0f}s ({errors} errors)", flush=True)

    if count >= 300:
        STATE_FILE.unlink(missing_ok=True)
        print("TARGET REACHED! State file cleaned.", flush=True)


if __name__ == "__main__":
    main()