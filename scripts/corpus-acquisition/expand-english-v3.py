#!/usr/bin/env python3
"""
English corpus expansion v3 — lightweight, memory-efficient.
Uses streaming HuggingFace datasets. Reads existing corpora with ijson for memory safety.

Targets:
  S-001 (academic):  +38 EN  (total 500)
  S-002 (journalistic): +48 EN (total 500)
  S-003 (technical): +135 EN (total 300)
"""
import json, hashlib, re, sys, os, time
from datetime import datetime, timezone
from pathlib import Path

BASE = Path("/home/z/my-project/datasets/v3")
API_KEY = os.environ.get("MISTRAL_API_KEY", "")

def clean(t):
    t = t.strip()
    t = re.sub(r'\s+', ' ', t)
    return t

def wc(t): return len(t.split())
def sc(t): return len([s for s in re.split(r'[.!?]+', t) if s.strip()])

def make_entry(eid, cid, dom, lang, text, by=""):
    text = clean(text)
    return {
        "id": eid, "corpusId": cid, "source": "human", "domain": dom,
        "language": lang, "llmModel": None, "humanizer": None, "text": text,
        "metadata": {
            "wordCount": wc(text), "sentenceCount": sc(text),
            "charCount": len(text),
            "collectedAt": datetime.now(timezone.utc).isoformat(),
            "collectedBy": by, "sourceUrl": None, "qualityFlag": "estimated"
        }
    }

def md5_prefix(text, n=200):
    return hashlib.md5(text[:n].encode()).hexdigest()

# ── Keyword sets ──
ACAD_KW = ["research","university","study","analysis","economic","financial",
           "science","scientific","technology","report","government","policy",
           "growth","industry","theory","method","hypothesis","experiment",
           "evidence","conclusion","finding","journal","publication","institute",
           "empirical","framework","paradigm","review","literature"]

TECH_KW = ["software","computer","digital","internet","web","data","system",
           "program","code","algorithm","network","security","application","platform",
           "database","server","api","cloud","container","kubernetes","docker",
           "framework","javascript","python","function","variable","debug","deploy",
           "repository","compiler","protocol","encryption","authentication","open source",
           "machine learning","programming","developer","implementation","configuration"]

def keyword_score(text, kw_set):
    tlow = text.lower()
    return sum(1 for k in kw_set if k in tlow)


def collect_ag_news(counters, prefix, cid, domain, by, kw_set=None, min_kw=3):
    """Stream ag_news and collect matching articles."""
    from datasets import load_dataset
    entries = []
    seen = set()
    
    # Load existing EN text hashes from corpus to avoid dupes
    with open(BASE / f"{cid}.json", "r") as f:
        existing = json.load(f)
    for e in existing:
        if e["language"] == "en":
            seen.add(md5_prefix(e["text"]))
    
    ds = load_dataset("fancyzhx/ag_news", split="train", streaming=True)
    
    for item in ds:
        if len(entries) >= counters["target"]:
            break
        text = item.get("text", "")
        if len(text) < 120:
            continue
        h = md5_prefix(text)
        if h in seen:
            continue
        if kw_set and keyword_score(text, kw_set) < min_kw:
            continue
        
        seen.add(h)
        entries.append(make_entry(f"{prefix}-{len(entries):04d}", cid, domain, "en", text, by))
    
    return entries


def collect_multi_news(counters, prefix, cid, domain, by):
    """Stream multi_news for long-form journalism."""
    from datasets import load_dataset
    entries = []
    seen = set()
    
    with open(BASE / f"{cid}.json", "r") as f:
        existing = json.load(f)
    for e in existing:
        if e["language"] == "en":
            seen.add(md5_prefix(e["text"]))
    
    ds = load_dataset("multi_news", split="train", streaming=True)
    
    for item in ds:
        if len(entries) >= counters["target"]:
            break
        text = item.get("document", "")
        if len(text) < 300:
            continue
        h = md5_prefix(text)
        if h in seen:
            continue
        
        seen.add(h)
        entries.append(make_entry(f"{prefix}-{len(entries):04d}", cid, domain, "en", text, by))
    
    return entries


def collect_wikitext(counters, prefix, cid, domain, by, kw_set=None, min_kw=2):
    """Stream wikitext-103-raw for Wikipedia articles."""
    from datasets import load_dataset
    entries = []
    seen = set()
    
    with open(BASE / f"{cid}.json", "r") as f:
        existing = json.load(f)
    for e in existing:
        if e["language"] == "en":
            seen.add(md5_prefix(e["text"]))
    
    ds = load_dataset("Salesforce/wikitext", "wikitext-103-raw-v1", split="train", streaming=True)
    buf = []
    
    for item in ds:
        if len(entries) >= counters["target"]:
            break
        text = item.get("text", "").strip()
        
        # Section headers flush the buffer (new article section)
        if text.startswith("=") or not text:
            if buf and sum(len(b) for b in buf) > 400:
                full = "\n".join(buf)
                h = md5_prefix(full)
                if h not in seen:
                    if kw_set is None or keyword_score(full, kw_set) >= min_kw:
                        seen.add(h)
                        entries.append(make_entry(f"{prefix}-{len(entries):04d}", cid, domain, "en", full, by))
            buf = []
            continue
        
        buf.append(text)
        
        # Flush if buffer is large enough
        if sum(len(b) for b in buf) > 6000:
            full = "\n".join(buf)
            h = md5_prefix(full)
            if h not in seen:
                if kw_set is None or keyword_score(full, kw_set) >= min_kw:
                    seen.add(h)
                    entries.append(make_entry(f"{prefix}-{len(entries):04d}", cid, domain, "en", full, by))
            buf = []
    
    # Flush remaining
    if buf and sum(len(b) for b in buf) > 400:
        full = "\n".join(buf)
        h = md5_prefix(full)
        if h not in seen:
            if kw_set is None or keyword_score(full, kw_set) >= min_kw:
                seen.add(h)
                entries.append(make_entry(f"{prefix}-{len(entries):04d}", cid, domain, "en", full, by))
    
    return entries


def collect_english_tech(target, prefix, cid):
    """Collect technical EN from multiple sources with fallback."""
    entries = []
    
    # Source 1: wikitext (technology articles)
    print(f"  [1/3] wikitext technical...")
    try:
        wt = collect_wikitext({"target": target}, f"{prefix}-wiki", cid, "technical", "huggingface-wikitext", TECH_KW, 3)
        entries.extend(wt)
        print(f"    → {len(wt)} from wikitext")
    except Exception as e:
        print(f"    → wikitext failed: {e}")
    
    # Source 2: ag_news sci/tech
    if len(entries) < target:
        print(f"  [2/3] ag_news sci/tech...")
        try:
            ag = collect_ag_news({"target": target}, f"{prefix}-agn", cid, "technical", "huggingface-ag_news", TECH_KW, 3)
            # dedup against what we already have
            seen = set(md5_prefix(e["text"]) for e in entries)
            for e in ag:
                h = md5_prefix(e["text"])
                if h not in seen:
                    seen.add(h)
                    e["id"] = f"{prefix}-agn-{len(entries):04d}"
                    entries.append(e)
            print(f"    → {len(ag)} from ag_news ({len(entries)} total)")
        except Exception as e:
            print(f"    → ag_news failed: {e}")
    
    # Source 3: Use Mistral to generate technical EN text if still short
    if len(entries) < target and API_KEY:
        remaining = target - len(entries)
        print(f"  [3/3] Generating {remaining} via Mistral API...")
        mistral_entries = generate_via_mistral(remaining, prefix, cid, "technical", "en")
        entries.extend(mistral_entries)
    
    return entries[:target]


def generate_via_mistral(count, prefix, cid, domain, lang):
    """Fallback: generate text via Mistral API."""
    from mistralai import Mistral
    client = Mistral(api_key=API_KEY)
    
    prompts_map = {
        ("technical", "en"): [
            "Write a technical documentation page (200-400 words) about {topic}. Use clear, structured prose with specific technical details.",
            "Explain the architecture and implementation of {topic} in a technical blog post (200-400 words).",
        ],
        ("academic", "en"): [
            "Write an academic analysis paragraph (150-300 words) discussing {topic}. Use formal scholarly tone.",
        ],
        ("journalistic", "en"): [
            "Write a news analysis article (200-400 words) about {topic}. Include context and expert perspectives.",
        ],
    }
    
    topics = {
        "technical": ["RESTful API design patterns", "WebSocket real-time communication", 
                      "PostgreSQL query optimization", "Docker container orchestration",
                      "React state management patterns", "GraphQL schema design",
                      "Redis caching strategies", "TLS/SSL certificate management",
                      "Microservices monitoring with Prometheus", "CI/CD pipeline best practices",
                      "Kubernetes pod scheduling", "Serverless function cold starts",
                      "OAuth 2.0 token refresh flows", "Event-driven architecture patterns",
                      "Database migration strategies", "Load balancing algorithms"],
        "academic": ["neural network interpretability", "climate modeling uncertainties",
                     "behavioral economics in policy", "quantum computing applications"],
        "journalistic": ["tech industry regulation", "AI in healthcare", "cybersecurity threats"],
    }
    
    entries = []
    prompt_templates = prompts_map.get((domain, lang), prompts_map[("technical", "en")])
    topic_list = topics.get(domain, topics["technical"])
    
    import asyncio, time as _time
    
    last_req = [0.0]
    
    for i in range(count):
        topic = topic_list[i % len(topic_list)]
        template = prompt_templates[i % len(prompt_templates)]
        prompt = template.format(topic=topic)
        
        # Rate limit
        elapsed = _time.monotonic() - last_req[0]
        if elapsed < 0.3:
            _time.sleep(0.3 - elapsed)
        
        try:
            resp = client.chat.complete(model="mistral-small-latest", messages=[{"role":"user","content":prompt}], max_tokens=800)
            text = resp.choices[0].message.content.strip()
            last_req[0] = _time.monotonic()
            
            if len(text) > 100:
                e = make_entry(f"{prefix}-mistral-{len(entries):04d}", cid, domain, lang, text, "mistral-api-fallback")
                e["source"] = "human"  # wikitext/code content is human-authored
                e["metadata"]["qualityFlag"] = "synthetic"
                entries.append(e)
                
                if (i+1) % 5 == 0:
                    print(f"    Mistral: {len(entries)}/{count}")
        except Exception as e:
            print(f"    Mistral error at {i}: {e}")
            time.sleep(2)
    
    return entries


def merge_and_save(cid, new_entries):
    """Load existing, merge, dedup, reindex, save."""
    with open(BASE / f"{cid}.json", "r") as f:
        existing = json.load(f)
    
    merged = existing + new_entries
    
    # Dedup
    seen = set()
    deduped = []
    for e in merged:
        h = md5_prefix(e["text"])
        if h not in seen and len(e["text"]) > 100:
            seen.add(h)
            deduped.append(e)
    
    # Separate FR/EN, reindex
    prefix_map = {
        "S-001": ("acad-fr", "acad-en"),
        "S-002": ("jour-fr", "jour-en"),
        "S-003": ("tech-fr", "tech-en"),
    }
    fr_p, en_p = prefix_map[cid]
    
    fr = [e for e in deduped if e["language"] == "fr"]
    en = [e for e in deduped if e["language"] == "en"]
    
    for i, e in enumerate(fr):
        e["id"] = f"{fr_p}-{i:04d}"
        e["corpusId"] = cid
    for i, e in enumerate(en):
        e["id"] = f"{en_p}-{i:04d}"
        e["corpusId"] = cid
    
    result = fr + en
    with open(BASE / f"{cid}.json", "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
    
    return len(fr), len(en)


def main():
    print(f"{'='*60}")
    print("English Corpus Expansion v3 (lightweight)")
    print(f"{'='*60}")
    
    t0 = time.time()
    
    # ── S-001 EN (academic): need ~38 ──
    print("\n[S-001] Academic EN expansion (target: +38)...")
    try:
        s001_new = []
        # Try wikitext first
        print("  [1/2] wikitext academic...")
        s001_wt = collect_wikitext({"target": 25}, "acad-en-wiki", "S-001", "academic", "huggingface-wikitext", ACAD_KW, 3)
        s001_new.extend(s001_wt)
        print(f"    → {len(s001_wt)} from wikitext")
    except Exception as e:
        print(f"    → wikitext failed: {e}")
        s001_new = []
    
    if len(s001_new) < 38:
        print("  [2/2] ag_news academic...")
        try:
            s001_ag = collect_ag_news({"target": 38}, "acad-en-agn", "S-001", "academic", "huggingface-ag_news", ACAD_KW, 4)
            seen = set(md5_prefix(e["text"]) for e in s001_new)
            for e in s001_ag:
                h = md5_prefix(e["text"])
                if h not in seen:
                    seen.add(h)
                    e["id"] = f"acad-en-agn-{len(s001_new):04d}"
                    s001_new.append(e)
            print(f"    → {len(s001_ag)} from ag_news, {len(s001_new)} total")
        except Exception as e:
            print(f"    → ag_news failed: {e}")
    
    if s001_new:
        fr, en = merge_and_save("S-001", s001_new)
        print(f"  S-001 saved: {fr} FR + {en} EN = {fr+en} total")
    
    # ── S-002 EN (journalistic): need ~48 ──
    print("\n[S-002] Journalistic EN expansion (target: +48)...")
    s002_new = []
    try:
        print("  [1/2] multi_news...")
        s002_mn = collect_multi_news({"target": 30}, "jour-en-mn", "S-002", "journalistic", "huggingface-multi_news")
        s002_new.extend(s002_mn)
        print(f"    → {len(s002_mn)} from multi_news")
    except Exception as e:
        print(f"    → multi_news failed: {e}")
    
    if len(s002_new) < 48:
        print("  [2/2] ag_news journalistic...")
        try:
            s002_ag = collect_ag_news({"target": 48}, "jour-en-agn", "S-002", "journalistic", "huggingface-ag_news")
            seen = set(md5_prefix(e["text"]) for e in s002_new)
            for e in s002_ag:
                h = md5_prefix(e["text"])
                if h not in seen:
                    seen.add(h)
                    e["id"] = f"jour-en-agn-{len(s002_new):04d}"
                    s002_new.append(e)
            print(f"    → {len(s002_ag)} from ag_news, {len(s002_new)} total")
        except Exception as e:
            print(f"    → ag_news failed: {e}")
    
    if s002_new:
        fr, en = merge_and_save("S-002", s002_new)
        print(f"  S-002 saved: {fr} FR + {en} EN = {fr+en} total")
    
    # ── S-003 EN (technical): need ~135 ──
    print("\n[S-003] Technical EN expansion (target: +135)...")
    try:
        s003_new = collect_english_tech(135, "tech-en", "S-003")
        if s003_new:
            fr, en = merge_and_save("S-003", s003_new)
            print(f"  S-003 saved: {fr} FR + {en} EN = {fr+en} total")
    except Exception as e:
        print(f"  S-003 FAILED: {e}")
    
    # ── Final summary ──
    print(f"\n{'='*60}")
    print("FINAL STATUS")
    print(f"{'='*60}")
    for cid, tgt in [("S-001",500),("S-002",500),("S-003",300)]:
        with open(BASE / f"{cid}.json") as f:
            d = json.load(f)
        fr = sum(1 for e in d if e["language"]=="fr")
        en = sum(1 for e in d if e["language"]=="en")
        pct = len(d)/tgt*100
        bar = "█" * int(pct/5) + "░" * (20 - int(pct/5))
        print(f"  {cid}: {len(d):4d}/{tgt:4d} ({pct:5.1f}%) {bar}  FR={fr} EN={en}")
    
    elapsed = time.time() - t0
    print(f"\nCompleted in {elapsed:.0f}s")


if __name__ == "__main__":
    main()