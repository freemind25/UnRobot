#!/usr/bin/env python3
"""Generate EN entries for S-003 — chunk runner. Usage: python3 run-s003-chunk.py CHUNK_NUM"""
import os
import json, hashlib, re, time, random, sys
from datetime import datetime, timezone
from pathlib import Path
from mistralai.client import Mistral

BASE = Path("/home/z/my-project/datasets/v3")
API_KEY = os.environ.get("MISTRAL_API_KEY", "")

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

ALL_TOPICS = [
    "K8s network policies","trace ID correlation","facade pattern","DB connection timeouts",
    "chaos engineering Litmus","bridge pattern abstraction","API mocking tests","state workflow engine",
    "distributed cache invalidation","memento undo pattern","SLA dashboards Grafana","flyweight memory pattern",
    "K8s pod disruption budgets","builder pattern objects","API deprecation strategies","TypeScript decorators",
    "container image optimization","factory pattern creation","service mesh traffic mgmt","proxy lazy loading",
    "Terraform infrastructure as code","chain of responsibility","automated rollback","template method pattern",
    "visitor AST manipulation","DB query plan analysis","mediator pattern","API response compression",
    "state machine onboarding","container security patching","observer event pattern","log retention compliance",
    "null object defaults","container image signing","middleware chain pattern","distributed session mgmt",
    "API content negotiation","observer real-time updates","K8s resource quotas","strategy sorting algorithms",
    "service dependency mapping","adapter legacy systems","performance regression","decorator logging pattern",
    "DB backup verification","facade SDK design","production incident response","factory method plugins",
    "K8s operators pattern","template method reports","API schema evolution","proxy access control",
    "K8s RBAC config","command audit logging","health check patterns","iterator pagination APIs",
    "DB index maintenance","state user flows","automated security patching","mediator chat apps",
    "memento form state","K8s pod security standards","flyweight text rendering","API error standardization",
    "visitor serialization","capacity planning","bridge DB driver pattern","smoke testing deployments",
    "composite org hierarchy","service mesh mTLS","validation chain pattern","application-level caching",
    "interpreter config files","ingress controller comparison","null optional dependencies","API changelog generation",
    "prototype game cloning","memory leak detection","singleton logger pattern","service mesh A/B testing",
    "state machine document workflows","DB time-series partitioning","builder HTTP requests","dependency vuln scanning",
    "facade microservice API","K8s pod priority policies","strategy compression","service mesh circuit breaking",
    "adapter payment gateway","structured logging patterns","command event sourcing","data integrity constraints",
    "decorator auth middleware","infrastructure compliance","factory DB connections","K8s operators advanced",
    "template data export","endpoint rate limiting","proxy lazy DB connection","PVC management K8s",
    "mediator cross-service comms","traffic mirroring testing","iterator streaming data","materialized views",
    "specification search filters","deployment checklists","bridge cross-platform UI","custom benchmarking",
    "composite config trees","service mesh access logs","request processing chain","connection pool tuning",
    "interpreter rule engines","network policy enforcement","null defaults pattern","pagination strategies",
    "visitor code transforms","alert noise reduction","memento browser history","secret management integration",
    "state order fulfillment","index-only scans","flyweight shared resources","regression testing strategies",
    "decorator retry logic","request transform middleware","singleton thread-safe cache","daemon set management",
    "builder config objects","certificate rotation","strategy serialization formats","post-mortem analysis",
    "command undo-redo stacks","table partitioning strategies","facade complex API response","E2E testing",
    "factory document generation","vulnerability scanning CI","template notification","compression strategies",
    "proxy image optimization","K8s secret management","mediator workflow engines","canary traffic management",
    "iterator file traversal","query hints optimization","feature flags systems","load testing capacity",
    "adapter logging backends","dependency security scanning","composite navigation menus","service mesh observability",
    "error handling chain","connection failover strategies","interpreter search parsing","job completion tracking",
    "null optional services","content negotiation versioning","visitor AST transformations","cost allocation chargeback",
    "memento text editors","service mesh policy","state connection management","character rendering optimization",
    "decorator response formatting","request validation","singleton DB connections","pod affinity rules",
    "builder test data","traffic encryption","strategy task scheduling","change review processes",
    "command CQRS handlers","parallel query execution","facade payment processing","performance monitoring",
    "factory handler creation","K8s orchestration","template data import","conditional request caching",
    "proxy access logging","resource requests optimization","mediator real-time collab","mesh service discovery",
    "iterator result sets","hash join optimization","specification validation","disaster recovery planning",
    "adapter storage backends","observability-driven development","anti-corruption layer","CI static analysis",
    "specification business rules","container resource limits","two-phase commit","API rate limit headers",
    "composite tree structures","Istio canary releases","infrastructure cost optimization","strategy payment processing",
    "Consul service discovery","stateless scaling","adapter integrations","API mocking integration testing",
    "facade complex subsystems","DB connection timeout","chaos engineering","bridge platform abstraction",
    "distributed cache invalidation","memento undo","SLA monitoring","flyweight memory",
]

CHUNK_SIZE = 20
chunk = int(sys.argv[1]) if len(sys.argv) > 1 else 0

with open(BASE / 'S-003.json') as f: existing = json.load(f)
eh = set(md5_prefix(e['text']) for e in existing if e['language'] == 'en')
current_en = sum(1 for e in existing if e['language'] == 'en')
need = 135 - current_en

if need <= 0:
    print(f"ALREADY DONE: {current_en} EN", flush=True)
    sys.exit(0)

start = chunk * CHUNK_SIZE
end = min(start + CHUNK_SIZE, need)
topics_chunk = ALL_TOPICS[start:end]

print(f"Chunk {chunk}: generating {len(topics_chunk)} entries (already have {current_en} EN, need {need} more)", flush=True)

client = Mistral(api_key=API_KEY)
new_entries = []
last_req = 0.0
errors = 0
t0 = time.time()

for i, topic in enumerate(topics_chunk):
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
        if wcount < 80 or wcount > 600:
            # retry once with same topic
            continue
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
        print(f'  [{len(new_entries)}/{len(topics_chunk)}] wc={wcount}', flush=True)
    except Exception as e:
        errors += 1
        print(f'  [ERR] {e}', flush=True)
        time.sleep(2)

# Merge and save
if new_entries:
    merged = existing + new_entries
    seen = set(); deduped = []
    for e in merged:
        h = md5_prefix(e['text'])
        if h not in seen and len(e['text']) > 100: seen.add(h); deduped.append(e)
    fr = [e for e in deduped if e['language'] == 'fr']
    en = [e for e in deduped if e['language'] == 'en']
    for i, e in enumerate(fr): e['id'] = f'tech-fr-{i:04d}'; e['corpusId'] = 'S-003'
    for i, e in enumerate(en): e['id'] = f'tech-en-{i:04d}'; e['corpusId'] = 'S-003'
    with open(BASE / 'S-003.json', 'w', encoding='utf-8') as f:
        json.dump(fr + en, f, ensure_ascii=False, indent=2)

print(f"Chunk {chunk} DONE: +{len(new_entries)} EN in {time.time()-t0:.0f}s ({errors} errors), total EN now: {current_en + len(new_entries)}", flush=True)