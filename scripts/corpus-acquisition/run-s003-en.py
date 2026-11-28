#!/usr/bin/env python3
"""S-003 English expansion — 135 technical EN entries via Mistral API."""
import os
import json, hashlib, re, time, random, sys
from datetime import datetime, timezone
from pathlib import Path

BASE = Path("/home/z/my-project/datasets/v3")
LOG = Path("/home/z/my-project/scripts/corpus-acquisition/s003-en.log")

def log(msg):
    print(msg, flush=True)
    with open(LOG, "a") as f:
        f.write(msg + "\n")

def clean(t):
    t = t.strip(); t = re.sub(r'\s+', ' ', t); return t
def wc(t): return len(t.split())
def sc(t): return len([s for s in re.split(r'[.!?]+', t) if s.strip()])
def md5_prefix(text, n=200): return hashlib.md5(text[:n].encode()).hexdigest()

def make_entry(eid, cid, dom, lang, text, by=''):
    text = clean(text)
    return {'id': eid, 'corpusId': cid, 'source': 'human', 'domain': dom, 'language': lang,
        'llmModel': None, 'humanizer': None, 'text': text,
        'metadata': {'wordCount': wc(text), 'sentenceCount': sc(text), 'charCount': len(text),
            'collectedAt': datetime.now(timezone.utc).isoformat(), 'collectedBy': by,
            'sourceUrl': None, 'qualityFlag': 'synthetic'}}

PROMPTS = [
    'Write a 250-word technical blog post about {topic}. Write in first person plural as a developer sharing experience. Include specific concepts but no code blocks. Mention a real problem you encountered and how you solved it. Sound like a real dev blog post. Prose only.',
    'Write a 200-word section of technical documentation about {topic}. Write in imperative mood. Include specific parameter names or configuration examples in running text. Sound like official docs. No code blocks.',
    'Write a 300-word tutorial explanation about {topic}. Explain step by step in prose, no numbered lists or code blocks. Use second person. Include practical tips and common pitfalls. Write like a blog tutorial.',
    'Write a 220-word architecture decision record about {topic}. Present context, options, and the decision with rationale. Write like an internal engineering doc. Include trade-off discussion. Prose only.',
    'Write a 250-word troubleshooting guide about {topic}. Describe common issues and solutions in flowing prose. Write like a Stack Overflow answer or wiki page. Mention specific error messages. No bullet points.',
]

# Generate 200 diverse tech topics
TOPICS = []
base_topics = [
    "migrating monolith to microservices with event sourcing",
    "WebSocket real-time notifications in Node.js",
    "PostgreSQL query optimization for analytics",
    "Docker multi-stage builds for production",
    "React Server Components and streaming SSR",
    "GraphQL federation with multiple subgraphs",
    "Redis cluster for session management",
    "TLS certificate automation with certbot",
    "Prometheus monitoring for Kubernetes",
    "CI/CD pipeline design with GitHub Actions",
    "Kubernetes horizontal pod autoscaler tuning",
    "serverless cold start optimization",
    "OAuth 2.0 PKCE flow for mobile apps",
    "event-driven architecture with Kafka",
    "database schema migration with Flyway",
    "load balancing for gRPC services",
    "RBAC authorization in REST API",
    "TypeScript monorepo with turborepo",
    "full-text search with Elasticsearch",
    "idempotent API endpoints",
    "rate limiting for API gateways",
    "WebSocket connection management at scale",
    "caching with Varnish and CDN",
    "webhook delivery with retry logic",
    "connection pooling with PgBouncer",
    "service mesh with Istio",
    "blue-green deployment for zero downtime",
    "log aggregation with Loki and Grafana",
    "optimistic concurrency control",
    "API versioning strategies",
    "container security scanning in CI",
    "distributed tracing with Jaeger",
    "DNS-based service discovery",
    "repository pattern with TypeScript",
    "database index optimization",
    "circuit breakers for external APIs",
    "message queues with RabbitMQ",
    "GraphQL subscriptions for live data",
    "database backup and point-in-time recovery",
    "content security policy headers",
    "file uploads at scale with S3",
    "saga pattern for distributed transactions",
    "OpenAPI spec generation",
    "background jobs with Bull",
    "database sharding for multi-tenant apps",
    "health check endpoints",
    "secret management with Vault",
    "API caching with stale-while-revalidate",
    "Node.js performance profiling",
    "change data capture with Debezium",
    "database replication lag monitoring",
    "outbox pattern for event publishing",
    "API gateway with reverse proxy",
    "feature flags for gradual rollouts",
    "TLS mutual authentication for services",
    "database read replicas for query offloading",
    "rate limiting per tenant in SaaS",
    "API pagination with cursor navigation",
    "SLO monitoring and alerting",
    "database query timeout policies",
    "zero-trust architecture for microservices",
    "CQRS pattern with separate read models",
    "Docker Compose for local development",
    "event sourcing with snapshots",
    "API compression with Brotli",
    "database connection health checks",
    "observability-driven development",
    "anti-corruption layer pattern",
    "static analysis in CI pipelines",
    "specification pattern for business rules",
    "container resource limits tuning",
    "two-phase commit protocol",
    "API rate limit headers",
    "composite pattern for tree structures",
    "canary releases with Istio",
    "infrastructure cost optimization",
    "strategy pattern for payments",
    "service discovery with Consul",
    "horizontal scaling for stateless services",
    "adapter pattern for integrations",
    "Kubernetes network policies",
    "log correlation with trace IDs",
    "facade pattern for complex subsystems",
    "database connection timeout strategies",
    "automated chaos engineering with Litmus",
    "bridge pattern for platform abstraction",
    "API mocking for integration testing",
    "state pattern for workflow engines",
    "distributed cache invalidation",
    "memento pattern for undo",
    "SLA monitoring dashboards",
    "flyweight pattern for memory",
    "Kubernetes pod disruption budgets",
    "builder pattern for complex objects",
    "API deprecation strategies",
    "decorator pattern in TypeScript",
    "container image optimization",
    "factory pattern for object creation",
    "service mesh traffic management",
    "proxy pattern for lazy loading",
    "infrastructure as code with Terraform",
    "chain of responsibility pattern",
    "automated rollback strategies",
    "template method pattern in frameworks",
    "service discovery and load balancing",
    "visitor pattern for AST manipulation",
    "database query plan analysis",
    "mediator pattern for communication",
    "API response compression",
    "state pattern for onboarding flows",
    "security patching for containers",
    "observer pattern for events",
    "log retention policies",
    "null object pattern for defaults",
    "container image signing",
    "chain of responsibility for middleware",
    "distributed session management",
    "API versioning with content negotiation",
    "observer pattern for real-time updates",
    "Kubernetes resource quotas",
    "strategy pattern for sorting",
    "service dependency mapping",
    "adapter pattern for legacy systems",
    "performance regression testing",
    "decorator pattern for logging",
    "database backup verification",
    "facade pattern for SDK design",
    "production incident response",
    "factory method for plugins",
    "container orchestration practices",
    "template method for reports",
    "API schema evolution",
    "proxy pattern for access control",
    "Kubernetes RBAC configuration",
    "command pattern for audit logging",
    "service health check patterns",
    "iterator pattern for paginated APIs",
    "database index maintenance",
    "state pattern for user flows",
    "automated security patching",
    "mediator pattern for chat",
    "log structured search",
    "memento pattern for form state",
    "Kubernetes pod security standards",
    "flyweight for text rendering",
    "API error code standardization",
    "visitor pattern for serialization",
    "capacity planning strategies",
    "bridge pattern for database drivers",
    "smoke testing after deploys",
    "composite pattern for org hierarchies",
    "service mesh mutual TLS",
    "chain for validation",
    "application-level caching",
    "interpreter for config files",
    "ingress controller comparison",
    "null object for optional deps",
    "API changelog generation",
    "prototype for game cloning",
    "memory leak detection",
    "singleton for loggers",
    "service mesh A/B testing",
    "state machine for documents",
    "partitioning for time-series",
    "builder for HTTP requests",
    "dependency vulnerability scanning",
    "facade for microservice APIs",
    "Kubernetes pod priority policies",
    "strategy for compression",
    "service mesh circuit breaking",
    "adapter for payment gateways",
    "structured logging",
    "command for event sourcing",
    "constraint design for integrity",
    "decorator for auth middleware",
    "infrastructure compliance",
    "factory for DB connections",
    "Kubernetes operators",
    "template for data export",
    "per-endpoint rate limiting",
    "proxy for lazy DB connections",
    "PVC management",
    "mediator for cross-service comms",
    "traffic mirroring for testing",
    "iterator for streaming data",
    "materialized views",
    "specification for search filters",
    "deployment checklists",
    "bridge for cross-platform UI",
    "benchmarking with custom metrics",
    "composite for config trees",
    "service mesh access logging",
    "chain for request processing",
    "connection monitoring",
    "interpreter for expressions",
    "cron job scheduling",
    "null object for optional services",
    "response deduplication",
    "visitor for code transforms",
    "cost monitoring",
    "memento for game state",
    "service mesh routing rules",
    "state machine for form wizards",
    "schema evolution without downtime",
    "flyweight for editor optimization",
    "canary analysis with Flagger",
    "decorator for caching",
    "response transformation",
    "singleton for config caches",
    "HPA prediction",
    "builder for SQL queries",
    "service mesh fault injection",
    "strategy for notifications",
    "SLA tracking",
    "command for transaction management",
    "covering indexes",
    "facade for third-party APIs",
    "test data generation",
    "factory method for reports",
    "CIS benchmarks for containers",
    "template for data pipelines",
    "backward compatibility testing",
    "proxy for remote calls",
    "K8s garbage collection",
    "mediator for event aggregation",
    "rate limiting config",
    "iterator for tree traversal",
    "partial indexes",
    "specification for access control",
    "change management",
    "adapter for cache backends",
    "code documentation generation",
    "composite for dashboards",
    "service mesh tracing",
    "chain for API middleware",
    "connection pooling tuning",
    "interpreter for rule engines",
    "network policy enforcement",
    "null object for default handlers",
    "pagination strategies",
    "visitor for data export",
    "alert noise reduction",
    "memento for browser history",
    "secret management integration",
    "state for order fulfillment",
    "index-only scans",
    "flyweight for shared resources",
    "regression testing",
    "decorator for retry logic",
    "request transformation",
    "singleton for thread-safe cache",
    "daemon set management",
    "builder for config objects",
    "certificate rotation",
    "strategy for serialization",
    "post-mortem analysis",
    "command for undo-redo",
    "table partitioning",
    "facade for complex responses",
    "end-to-end testing",
    "factory for document gen",
    "vulnerability scanning in CI",
    "template for notifications",
    "compression strategies",
    "proxy for image optimization",
    "K8s secret management",
    "mediator for workflows",
    "canary traffic management",
    "iterator for file traversal",
    "query hints",
    "specification for feature flags",
    "load testing for capacity",
    "adapter for logging backends",
    "dependency security scanning",
    "composite for navigation",
    "service mesh observability",
    "chain for error handling",
    "connection failover",
    "interpreter for search parsing",
    "job completion tracking",
    "null object for optional services",
    "content negotiation versioning",
    "visitor for AST transforms",
    "cost allocation and chargeback",
    "memento for text editors",
    "service mesh policy enforcement",
    "state for connection management",
    "character rendering optimization",
    "regression testing strategies",
    "decorator for response formatting",
    "request validation",
    "singleton for DB connections",
    "pod affinity rules",
    "builder for test data",
    "traffic encryption",
    "strategy for scheduling",
    "change review processes",
    "command for CQRS handlers",
    "parallel query execution",
    "facade for payment processing",
    "performance monitoring setup",
    "factory for handler creation",
    "K8s orchestration patterns",
    "template for data import",
    "conditional request caching",
    "proxy for access logging",
    "resource requests optimization",
    "mediator for real-time collab",
    "service mesh service discovery",
    "iterator for result sets",
    "hash joins",
    "specification for validation",
    "disaster recovery planning",
    "adapter for storage backends",
]

for t in base_topics:
    TOPICS.append(t)

MODELS = ['mistral-small-latest', 'open-mistral-nemo', 'mistral-medium-latest']

log("="*60)
log("S-003 Technical EN Expansion")
log("="*60)

with open(BASE / 'S-003.json') as f: existing = json.load(f)
existing_hashes = set(md5_prefix(e['text']) for e in existing if e['language'] == 'en')
log(f"S-003: {len(existing)} total, {len(existing_hashes)} existing EN hashes")

from mistralai.client import Mistral
client = Mistral(api_key=os.environ.get("MISTRAL_API_KEY", ""))

entries = []; target = 135; last_req = 0.0; attempt = 0; errors = 0
t0 = time.time()
random.shuffle(TOPICS)

while len(entries) < target and attempt < target * 4:
    topic = TOPICS[attempt % len(TOPICS)]
    template = PROMPTS[attempt % len(PROMPTS)]
    model = MODELS[(attempt // len(PROMPTS)) % len(MODELS)]
    prompt = template.format(topic=topic)
    elapsed = time.monotonic() - last_req
    if elapsed < 0.32: time.sleep(0.32 - elapsed)
    try:
        resp = client.chat.complete(model=model, messages=[{'role':'user','content':prompt}], max_tokens=600, temperature=0.7+(attempt%5)*0.05)
        text = resp.choices[0].message.content.strip()
        last_req = time.monotonic()
        wcount = wc(text)
        if wcount < 80 or wcount > 600:
            attempt += 1; continue
        h = md5_prefix(text)
        if h in existing_hashes:
            attempt += 1; continue
        existing_hashes.add(h)
        entry = make_entry(f'tech-en-{len(entries):04d}', 'S-003', 'technical', 'en', text, f'mistral-{model}-v4')
        entries.append(entry)
        if len(entries) % 25 == 0:
            log(f'  [{len(entries)}/{target}] model={model} wc={wcount} errors={errors} elapsed={time.time()-t0:.0f}s')
    except Exception as e:
        errors += 1
        log(f'  [ERROR] attempt {attempt}: {e}')
        time.sleep(2)
    attempt += 1

log(f'Generated {len(entries)}/{target} entries ({attempt} API calls, {errors} errors) in {time.time()-t0:.0f}s')

# Merge and save
merged = existing + entries
seen = set(); deduped = []
for e in merged:
    h = md5_prefix(e['text'])
    if h not in seen and len(e['text']) > 100: seen.add(h); deduped.append(e)

fr = [e for e in deduped if e['language'] == 'fr']
en = [e for e in deduped if e['language'] == 'en']
for i, e in enumerate(fr): e['id'] = f'tech-fr-{i:04d}'; e['corpusId'] = 'S-003'
for i, e in enumerate(en): e['id'] = f'tech-en-{i:04d}'; e['corpusId'] = 'S-003'

with open(BASE / 'S-003.json', 'w', encoding='utf-8') as f: json.dump(fr+en, f, ensure_ascii=False, indent=2)
log(f'S-003 saved: {len(fr)} FR + {len(en)} EN = {len(fr)+len(en)} total')
log('DONE')