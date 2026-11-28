#!/usr/bin/env python3
"""
English corpus expansion for S-001, S-002, S-003 using lightweight HuggingFace datasets.
- S-002 EN: ag_news (news articles, 4 categories)
- S-001 EN: Filter ag_news for business/sci-tech (academic-adjacent)
- S-003 EN: Filter ag_news for sci/tech (technical content)
"""
import json, hashlib, re, sys
from datetime import datetime, timezone
from pathlib import Path
from collections import Counter
from datasets import load_dataset

BASE = Path("/home/z/my-project/datasets/v3")

def clean(t):
    t = t.strip()
    t = re.sub(r'\s+', ' ', t)
    return t

def wc(t): return len(t.split())
def sc(t): return len([s for s in re.split(r'[.!?]+', t) if s.strip()])

def make(eid, cid, dom, lang, text, by=""):
    text = clean(text)
    return {"id":eid,"corpusId":cid,"source":"human","domain":dom,"language":lang,"llmModel":None,"humanizer":None,"text":text,
        "metadata":{"wordCount":wc(text),"sentenceCount":sc(text),"charCount":len(text),"collectedAt":datetime.now(timezone.utc).isoformat(),"collectedBy":by,"sourceUrl":None,"qualityFlag":"estimated"}}

def load_cid(cid):
    p = BASE / f"{cid}.json"
    return json.loads(p.read_text()) if p.exists() else []

def save_cid(cid, entries):
    BASE.mkdir(parents=True, exist_ok=True)
    with open(BASE / f"{cid}.json", "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False, indent=2)

def dedup(entries):
    seen = set()
    out = []
    for e in entries:
        h = hashlib.md5(e["text"][:200].encode()).hexdigest()
        if h not in seen and len(e["text"]) > 100:
            seen.add(h)
            out.append(e)
    return out

ACAD_KW = ["research","university","study","analysis","economy","economic","market","financial",
           "science","scientific","technology","data","report","federal","government","policy",
           "growth","company","companies","industry","according","percent","billion","million"]
TECH_KW = ["software","computer","technology","digital","online","internet","web","data","system",
           "program","code","algorithm","network","security","device","application","platform",
           "google","microsoft","apple","chip","processor","robot","AI","machine learning"]

def main():
    print("Loading ag_news dataset (streaming)...")
    ds = load_dataset("ag_news", split="train", streaming=True)
    
    # AG News labels: 0=World, 1=Sports, 2=Business, 3=Sci/Tech
    s001_en, s002_en, s003_en = [], [], []
    seen = set()
    counter = 0
    
    # Targets
    s002_target = 80   # journalistic
    s001_target = 60   # academic (from business/world)
    s003_target = 50   # technical (from sci/tech)
    
    for item in ds:
        if len(s002_en) >= s002_target and len(s001_en) >= s001_target and len(s003_en) >= s003_target:
            break
        
        text = item.get("text", "")
        label = item.get("label", 0)
        if len(text) < 150:
            continue
        
        h = hashlib.md5(text[:200].encode()).hexdigest()
        if h in seen:
            continue
        seen.add(h)
        
        tlow = text.lower()
        
        # S-002: all news (journalistic)
        if len(s002_en) < s002_target:
            s002_en.append(make(f"jour-en-agnews-{len(s002_en):04d}", "S-002", "journalistic", "en", text, "huggingface-ag_news"))
            if len(s002_en) % 20 == 0:
                print(f"  S-002/EN: {len(s002_en)}/{s002_target}")
        
        # S-001: business + world news (academic-adjacent)
        if label in [0, 2] and len(s001_en) < s001_target:
            ak = sum(1 for k in ACAD_KW if k in tlow)
            if ak >= 4:
                s001_en.append(make(f"acad-en-agnews-{len(s001_en):04d}", "S-001", "academic", "en", text, "huggingface-ag_news"))
                if len(s001_en) % 15 == 0:
                    print(f"  S-001/EN: {len(s001_en)}/{s001_target}")
        
        # S-003: sci/tech news (technical)
        if label == 3 and len(s003_en) < s003_target:
            tk = sum(1 for k in TECH_KW if k in tlow)
            if tk >= 4:
                s003_en.append(make(f"tech-en-agnews-{len(s003_en):04d}", "S-003", "technical", "en", text, "huggingface-ag_news"))
                if len(s003_en) % 10 == 0:
                    print(f"  S-003/EN: {len(s003_en)}/{s003_target}")
        
        counter += 1
    
    print(f"\nProcessed {counter} articles from ag_news")
    print(f"  S-001/EN: {len(s001_en)} academic")
    print(f"  S-002/EN: {len(s002_en)} journalistic")
    print(f"  S-003/EN: {len(s003_en)} technical")
    
    # Merge and save
    for cid, new_entries in [("S-001", s001_en), ("S-002", s002_en), ("S-003", s003_en)]:
        if not new_entries:
            continue
        existing = load_cid(cid)
        prefix_fr = {"S-001":"acad-fr","S-002":"jour-fr","S-003":"tech-fr"}[cid]
        prefix_en = {"S-001":"acad-en","S-002":"jour-en","S-003":"tech-en"}[cid]
        
        merged = existing + new_entries
        merged = dedup(merged)
        
        # Separate FR and EN, reindex
        fr = [e for e in merged if e["language"] == "fr"]
        en = [e for e in merged if e["language"] == "en"]
        for i, e in enumerate(fr):
            e["id"] = f"{prefix_fr}-{i:04d}"
            e["corpusId"] = cid
        for i, e in enumerate(en):
            e["id"] = f"{prefix_en}-{i:04d}"
            e["corpusId"] = cid
        
        merged = fr + en
        save_cid(cid, merged)
        
        fr_w = sum(e["metadata"]["wordCount"] for e in fr)
        en_w = sum(e["metadata"]["wordCount"] for e in en)
        print(f"\n{cid}: {len(fr)} FR ({fr_w:,}w) + {len(en)} EN ({en_w:,}w) = {len(merged)} total")
    
    print("\nEnglish expansion complete!")

if __name__ == "__main__":
    main()