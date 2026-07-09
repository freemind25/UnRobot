#!/usr/bin/env python3
"""
S-005 Humanization Pipeline — simulate humanization via Mistral API.

Protocol:
1. Select 300 samples from S-004 (balanced across models/domains)
2. Apply 4 humanization strategies via prompt engineering:
   - quillbot: rephrase, preserve meaning, modify structure
   - quillbot-fluency: improve fluency, natural phrasing
   - undetectable-ai: rewrite to evade AI detection
   - prompt-rephrase: ask model to rephrase its own output
3. Save to S-005.json with full metadata

Rate limiting: ~3.5 req/s (Mistral free tier)
State tracking: resume-safe with .s005-state.json
"""
import json, hashlib, re, sys, os, time, random, asyncio
from datetime import datetime, timezone
from pathlib import Path
from collections import Counter

BASE = Path("/home/z/my-project/datasets/v3")
STATE_FILE = BASE / ".s005-state.json"
PROMPTS_FILE = Path("/home/z/my-project/corpora/prompts/ai-corpus-prompts.json")

MISTRAL_API_KEY = os.environ.get("MISTRAL_API_KEY", "")
MODELS = ["mistral-small-latest", "open-mistral-nemo", "mistral-medium-latest", "codestral-latest"]
RATE_LIMIT = 3.5  # requests per second
CONCURRENCY = 3

# Humanization strategy prompts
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
        "en": "Reformulate this text in your own words, changing the order of ideas and using different vocabulary. Write as if you were explaining the same thing to a friend. Do not comment, only provide the reformulated text.\n\nText:\n{original_text}\n\nReformulation:"
    }
}

# Distribution: how many samples per strategy
STRATEGY_DISTRIBUTION = {
    "quillbot": 100,
    "quillbot-fluency": 50,
    "undetectable-ai": 100,
    "prompt-rephrase": 50,
}


def load_s004():
    """Load S-004 entries, return as list."""
    with open(BASE / "S-004.json", "r") as f:
        return json.load(f)


def load_state():
    if STATE_FILE.exists():
        with open(STATE_FILE) as f:
            return json.load(f)
    return {"completed": [], "results": [], "last_index": 0}


def save_state(state):
    with open(STATE_FILE, "w") as f:
        json.dump(state, f, ensure_ascii=False, indent=2)


def select_samples(s004_entries, count=300):
    """Select balanced samples from S-004 across models and domains."""
    # Group by model and domain
    by_model = {}
    for e in s004_entries:
        m = e.get("metadata", {}).get("llmModel", e.get("llmModel", "unknown"))
        if m == "mistral-large-latest":
            m = "mistral-small-latest"  # mislabeled entries
        by_model.setdefault(m, []).append(e)
    
    selected = []
    per_model = count // 4  # 75 each
    
    for model, entries in sorted(by_model.items()):
        random.shuffle(entries)
        # Balance domains within each model
        by_dom = {}
        for e in entries:
            d = e.get("domain", "unknown")
            by_dom.setdefault(d, []).append(e)
        
        model_target = min(per_model, len(entries))
        model_selected = []
        
        # Distribute across domains
        domains = sorted(by_dom.keys())
        per_dom = model_target // max(len(domains), 1)
        
        for dom in domains:
            dom_entries = by_dom[dom][:per_dom + 2]
            model_selected.extend(dom_entries)
        
        selected.extend(model_selected[:model_target])
    
    # If we have more than needed, trim
    random.shuffle(selected)
    return selected[:count]


def assign_strategies(samples):
    """Assign humanization strategies to samples following the distribution."""
    assignments = []
    strategy_list = []
    for strategy, count in STRATEGY_DISTRIBUTION.items():
        strategy_list.extend([strategy] * count)
    
    random.shuffle(strategy_list)
    
    for i, sample in enumerate(samples):
        strategy = strategy_list[i] if i < len(strategy_list) else random.choice(list(STRATEGY_DISTRIBUTION.keys()))
        assignments.append((sample, strategy))
    
    return assignments


async def humanize_one(client, semaphore, sample, strategy, state_lock, results):
    """Humanize a single sample via Mistral API."""
    async with semaphore:
        parent_id = sample["id"]
        lang = sample["language"]
        original_text = sample["text"]
        original_wc = len(original_text.split())
        
        # Pick a model (different from the one that generated the original if possible)
        original_model = sample.get("metadata", {}).get("llmModel", "unknown")
        if original_model in ["mistral-large-latest", "unknown"]:
            original_model = "mistral-small-latest"
        
        available_models = [m for m in MODELS if m != original_model]
        if not available_models:
            available_models = MODELS
        model = random.choice(available_models)
        
        prompt_template = HUMANIZE_PROMPTS[strategy][lang]
        prompt = prompt_template.format(original_text=original_text)
        
        # Rate limiting
        await asyncio.sleep(0.3)
        
        try:
            # Use sync client in executor to avoid blocking
            loop = asyncio.get_event_loop()
            resp = await loop.run_in_executor(
                None,
                lambda: client.chat.complete(
                    model=model,
                    messages=[{"role": "user", "content": prompt}],
                    max_tokens=max(int(original_wc * 1.5), 400),
                    temperature=0.8 + random.random() * 0.2
                )
            )
            
            text = resp.choices[0].message.content.strip()
            
            if len(text) < 50:
                return None
            
            new_wc = len(text.split())
            wc_delta = new_wc - original_wc
            
            # Build S-005 entry
            prefix = f"human-{lang[:2]}-{strategy}"
            entry = {
                "id": f"{prefix}-{len(results):04d}",
                "corpusId": "S-005",
                "source": "humanized",
                "domain": sample["domain"],
                "language": lang,
                "llmModel": original_model,
                "humanizer": strategy,
                "text": text,
                "metadata": {
                    "wordCount": new_wc,
                    "sentenceCount": len([s for s in re.split(r'[.!?]+', text) if s.strip()]),
                    "charCount": len(text),
                    "collectedAt": datetime.now(timezone.utc).isoformat(),
                    "collectedBy": "s005-humanization-pipeline-v1",
                    "sourceUrl": None,
                    "qualityFlag": "synthetic",
                    "parentEntryId": parent_id,
                    "humanizationLevel": strategy,
                    "wordCountDelta": wc_delta,
                    "humanizerModel": model,
                }
            }
            
            return entry
            
        except Exception as e:
            print(f"  [ERROR] {parent_id} via {strategy}: {e}")
            await asyncio.sleep(1)
            return None


async def run_humanization():
    from mistralai import Mistral
    
    client = Mistral(api_key=MISTRAL_API_KEY)
    semaphore = asyncio.Semaphore(CONCURRENCY)
    
    # Load state
    state = load_state()
    existing_results = state.get("results", [])
    
    # Load S-004
    print("[1/4] Loading S-004...")
    s004 = load_s004()
    print(f"  S-004: {len(s004)} entries")
    
    # Select samples (excluding already completed)
    completed_ids = set(state.get("completed", []))
    remaining_target = 300 - len(existing_results)
    
    if remaining_target <= 0:
        print(f"  Already have {len(existing_results)} results, target reached!")
        return existing_results
    
    print(f"  Need {remaining_target} more humanized samples")
    
    # Select new samples
    available = [e for e in s004 if e["id"] not in completed_ids]
    random.shuffle(available)
    samples = available[:remaining_target + 50]  # extra buffer
    
    # Assign strategies
    assignments = assign_strategies(samples[:remaining_target])
    
    print(f"\n[2/4] Starting humanization ({len(assignments)} samples)...")
    print(f"  Strategies: {dict(Counter(s for _, s in assignments))}")
    
    # Process in batches
    BATCH_SIZE = 25
    all_results = list(existing_results)
    
    for batch_start in range(0, len(assignments), BATCH_SIZE):
        batch = assignments[batch_start:batch_start + BATCH_SIZE]
        
        tasks = []
        for sample, strategy in batch:
            task = humanize_one(client, semaphore, sample, strategy, None, all_results)
            tasks.append(task)
        
        batch_results = await asyncio.gather(*tasks, return_exceptions=True)
        
        batch_success = 0
        for result in batch_results:
            if isinstance(result, dict) and result:
                all_results.append(result)
                batch_success += 1
        
        # Save state after each batch
        state["results"] = all_results
        state["completed"] = [r.get("metadata", {}).get("parentEntryId", "") for r in all_results]
        state["last_index"] = batch_start + BATCH_SIZE
        save_state(state)
        
        elapsed_batch = (batch_start + BATCH_SIZE) / max(len(all_results), 1)
        print(f"  Batch {batch_start//BATCH_SIZE + 1}: +{batch_success} = {len(all_results)}/300 "
              f"({len(all_results)/300*100:.0f}%)")
        
        if len(all_results) >= 300:
            break
    
    return all_results


def save_s005(entries):
    """Save S-005.json and update manifest."""
    # Dedup
    seen = set()
    deduped = []
    for e in entries:
        h = hashlib.md5(e["text"][:200].encode()).hexdigest()
        if h not in seen:
            seen.add(h)
            deduped.append(e)
    
    # Reindex
    for i, e in enumerate(deduped):
        lang = e["language"]
        humanizer = e["humanizer"]
        e["id"] = f"human-{lang}-{humanizer}-{i:04d}"
        e["corpusId"] = "S-005"
    
    with open(BASE / "S-005.json", "w", encoding="utf-8") as f:
        json.dump(deduped, f, ensure_ascii=False, indent=2)
    
    # Compute manifest
    total_words = sum(e["metadata"]["wordCount"] for e in deduped)
    lang_d = {}
    dom_d = {}
    strat_d = {}
    model_d = {}
    for e in deduped:
        lang_d[e["language"]] = lang_d.get(e["language"], 0) + 1
        dom_d[e["domain"]] = dom_d.get(e["domain"], 0) + 1
        strat_d[e["humanizer"]] = strat_d.get(e["humanizer"], 0) + 1
        model_d[e["llmModel"]] = model_d.get(e["llmModel"], 0) + 1
    
    sj = json.dumps(sorted(deduped, key=lambda x: x["id"]), ensure_ascii=False)
    manifest = {
        "corpusId": "S-005",
        "name": "Corpus Humanisé",
        "description": "AI-generated text processed through humanization simulation (Mistral API prompt engineering) — QuillBot/Undetectable AI simulation",
        "version": "1.0.0",
        "language": list(lang_d.keys()),
        "targetSize": 300,
        "currentSize": len(deduped),
        "checksum": hashlib.sha256(sj.encode()).hexdigest(),
        "stats": {
            "totalWords": total_words,
            "avgWordCount": total_words / len(deduped) if deduped else 0,
            "minWordCount": min((e["metadata"]["wordCount"] for e in deduped), default=0),
            "maxWordCount": max((e["metadata"]["wordCount"] for e in deduped), default=0),
            "sourceDistribution": {"humanized": len(deduped)},
            "domainDistribution": dom_d,
            "languageDistribution": lang_d,
            "humanizerDistribution": strat_d,
            "modelDistribution": model_d,
            "qualityDistribution": {"synthetic": len(deduped)},
            "collectedByDistribution": {"s005-humanization-pipeline-v1": len(deduped)},
        },
        "lastUpdated": datetime.now(timezone.utc).isoformat(),
    }
    
    with open(BASE / "S-005-manifest.json", "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    
    print(f"\n  S-005.json: {len(deduped)} entries, {total_words:,} words")
    print(f"  S-005-manifest.json: updated")
    return len(deduped)


async def main():
    print(f"{'='*60}")
    print("S-005 Humanization Pipeline")
    print(f"{'='*60}")
    
    if not MISTRAL_API_KEY:
        print("ERROR: MISTRAL_API_KEY not set")
        sys.exit(1)
    
    t0 = time.time()
    
    # Run humanization
    results = await run_humanization()
    
    # Save
    print(f"\n[3/4] Saving S-005...")
    count = save_s005(results)
    
    # Summary
    elapsed = time.time() - t0
    print(f"\n[4/4] Summary")
    print(f"{'='*60}")
    print(f"  S-005: {count}/300 ({count/300*100:.0f}%)")
    print(f"  Time: {elapsed:.0f}s ({elapsed/60:.1f}min)")
    
    if count >= 300:
        print(f"  ✓ Target reached!")
        # Clean up state file
        if STATE_FILE.exists():
            STATE_FILE.unlink()


if __name__ == "__main__":
    asyncio.run(main())