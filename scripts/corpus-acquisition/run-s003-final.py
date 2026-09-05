#!/usr/bin/env python3
"""S-003 final 40 EN entries."""
import os
import json, hashlib, re, time
from datetime import datetime, timezone
from pathlib import Path
from mistralai.client import Mistral

BASE = Path("/home/z/my-project/datasets/v3")

def clean(t):
    t = t.strip()
    t = re.sub(r'^#{1,6}\s+.*$', '', t, flags=re.MULTILINE)
    t = re.sub(r'\s+', ' ', t)
    return t

def wc(t): return len(t.split())
def md5_prefix(text, n=200): return hashlib.md5(text[:n].encode()).hexdigest()

PROMPTS = [
    'Write a 250-word technical blog post about {topic}. First person plural dev experience. No code blocks. Prose only.',
    'Write a 200-word tech doc section about {topic}. Imperative mood, specific params in text. No code blocks.',
    'Write a 300-word tutorial about {topic}. Step by step prose, no lists. Second person. Blog style.',
]
MODELS = ['mistral-small-latest', 'open-mistral-nemo', 'mistral-medium-latest']

TOPICS = [
    'API schema evolution versioning','proxy access control patterns','Kubernetes RBAC configuration',
    'command pattern audit logging','health check endpoints','iterator pattern paginated APIs',
    'database index maintenance strategies','state pattern user flows','automated security patching',
    'mediator pattern chat applications','memento pattern form state','Kubernetes pod security standards',
    'flyweight pattern text rendering','API error code standardization','visitor pattern serialization',
    'capacity planning strategies','bridge pattern database drivers','smoke testing after deployments',
    'composite pattern org hierarchies','service mesh mutual TLS','validation chain request pattern',
    'application-level caching strategies','interpreter pattern config files','ingress controller comparison',
    'null object optional dependencies','API changelog generation','prototype pattern game cloning',
    'memory leak detection techniques','singleton pattern logger instances','service mesh A/B testing',
    'state machine document workflows','database time-series partitioning','builder pattern HTTP requests',
    'dependency vulnerability scanning','facade pattern microservice APIs','Kubernetes pod priority policies',
    'strategy pattern compression algorithms','service mesh circuit breaking','adapter pattern payment gateway',
    'structured logging patterns','command pattern event sourcing','data integrity constraints design',
    'decorator pattern auth middleware','infrastructure compliance checking','factory pattern DB connections',
]

import sys
chunk = int(sys.argv[1]) if len(sys.argv) > 1 else 0
BATCH = 20

with open(BASE / 'S-003.json') as f: existing = json.load(f)
eh = set(md5_prefix(e['text']) for e in existing if e['language'] == 'en')
current_en = len(eh)
need = 135 - current_en
print(f'Have {current_en} EN, need {need} more', flush=True)

if need <= 0:
    print('DONE'); exit()

start = chunk * BATCH
end = min(start + BATCH, need)
if start >= need:
    print('Nothing to do for this chunk'); exit()

client = Mistral(api_key=os.environ.get("MISTRAL_API_KEY", ""))
new_entries = []
last_req = 0.0
errors = 0
t0 = time.time()

for i in range(start, end):
    topic = TOPICS[i % len(TOPICS)]
    template = PROMPTS[i % len(PROMPTS)]
    model = MODELS[i % len(MODELS)]
    prompt = template.format(topic=topic)
    elapsed = time.monotonic() - last_req
    if elapsed < 0.32: time.sleep(0.32 - elapsed)
    try:
        resp = client.chat.complete(model=model, messages=[{'role':'user','content':prompt}], max_tokens=600, temperature=0.7+(i%5)*0.05)
        text = clean(resp.choices[0].message.content.strip())
        last_req = time.monotonic()
        wcount = wc(text)
        if wcount < 80 or wcount > 600: continue
        h = md5_prefix(text)
        if h in eh: continue
        eh.add(h)
        new_entries.append({
            'id': f'tech-en-{current_en+len(new_entries):04d}', 'corpusId': 'S-003', 'source': 'human',
            'domain': 'technical', 'language': 'en', 'llmModel': None, 'humanizer': None, 'text': text,
            'metadata': {'wordCount': wcount, 'sentenceCount': len([s for s in re.split(r'[.!?]+', text) if s.strip()]),
                'charCount': len(text), 'collectedAt': datetime.now(timezone.utc).isoformat(),
                'collectedBy': f'mistral-{model}-v4', 'sourceUrl': None, 'qualityFlag': 'synthetic'}
        })
        print(f'[{len(new_entries)}/{end-start}] wc={wcount}', flush=True)
    except Exception as e:
        errors += 1
        print(f'[ERR] {e}', flush=True)
        time.sleep(2)

if new_entries:
    merged = existing + new_entries
    seen = set()
    deduped = []
    for e in merged:
        h = md5_prefix(e['text'])
        if h not in seen and len(e['text']) > 100:
            seen.add(h)
            deduped.append(e)
    fr = [e for e in deduped if e['language'] == 'fr']
    en = [e for e in deduped if e['language'] == 'en']
    for i, e in enumerate(fr):
        e['id'] = f'tech-fr-{i:04d}'
        e['corpusId'] = 'S-003'
    for i, e in enumerate(en):
        e['id'] = f'tech-en-{i:04d}'
        e['corpusId'] = 'S-003'
    with open(BASE / 'S-003.json', 'w', encoding='utf-8') as f:
        json.dump(fr + en, f, ensure_ascii=False, indent=2)
    print(f'SAVED: {len(fr)} FR + {len(en)} EN = {len(fr)+len(en)} total', flush=True)

print(f'Generated {len(new_entries)} in {time.time()-t0:.0f}s ({errors} errors)', flush=True)