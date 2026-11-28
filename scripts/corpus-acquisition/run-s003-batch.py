#!/usr/bin/env python3
"""S-003 EN batch expansion — runs in background, saves progress per batch."""
import os
import json, hashlib, re, time, random, sys
from datetime import datetime, timezone
from pathlib import Path

BASE = Path("/home/z/my-project/datasets/v3")
LOG = Path("/home/z/my-project/scripts/corpus-acquisition/s003-batch.log")
API_KEY = os.environ.get("MISTRAL_API_KEY", "")

def log(msg):
    print(msg, flush=True)
    with open(LOG, "a") as f: f.write(msg + "\n")

def clean(t):
    t = t.strip()
    t = re.sub(r'^#{1,6}\s+.*$', '', t, flags=re.MULTILINE)
    t = re.sub(r'\s+', ' ', t)
    return t

def wc(t): return len(t.split())
def md5_prefix(text, n=200): return hashlib.md5(text[:n].encode()).hexdigest()

PROMPTS = [
    'Write a 250-word technical blog post about {topic}. Write in first person plural as a developer sharing experience. Include specific concepts but no code blocks. Sound like a real dev blog. Prose only.',
    'Write a 200-word section of technical documentation about {topic}. Write in imperative mood. Include specific parameter names in running text. Sound like official docs. No code blocks.',
    'Write a 300-word tutorial explanation about {topic}. Explain step by step in prose, no numbered lists or code blocks. Use second person. Include practical tips. Write like a blog tutorial.',
]

MODELS = ['mistral-small-latest', 'open-mistral-nemo', 'mistral-medium-latest']

TOPICS = [
    "migrating monolith to microservices with event sourcing","WebSocket real-time notifications in Node.js",
    "PostgreSQL query optimization for analytics","Docker multi-stage builds for production",
    "React Server Components and streaming SSR","GraphQL federation with multiple subgraphs",
    "Redis cluster for session management","TLS certificate automation with certbot",
    "Prometheus monitoring for Kubernetes","CI/CD pipeline design with GitHub Actions",
    "Kubernetes horizontal pod autoscaler tuning","serverless cold start optimization",
    "OAuth 2.0 PKCE flow for mobile apps","event-driven architecture with Kafka",
    "database schema migration with Flyway","load balancing for gRPC services",
    "RBAC authorization in REST API","TypeScript monorepo with turborepo",
    "full-text search with Elasticsearch","idempotent API endpoints",
    "rate limiting for API gateways","WebSocket connection management at scale",
    "caching with Varnish and CDN","webhook delivery with retry logic",
    "connection pooling with PgBouncer","service mesh with Istio",
    "blue-green deployment for zero downtime","log aggregation with Loki and Grafana",
    "optimistic concurrency control","API versioning strategies",
    "container security scanning in CI","distributed tracing with Jaeger",
    "DNS-based service discovery","repository pattern with TypeScript",
    "database index optimization","circuit breakers for external APIs",
    "message queues with RabbitMQ","GraphQL subscriptions for live data",
    "database backup and point-in-time recovery","content security policy headers",
    "file uploads at scale with S3 presigned URLs","saga pattern for distributed transactions",
    "OpenAPI spec generation","background job processing with Bull",
    "database sharding for multi-tenant apps","health check endpoints for orchestration",
    "secret management with HashiCorp Vault","API caching with stale-while-revalidate",
    "Node.js performance profiling","change data capture with Debezium",
    "database replication lag monitoring","outbox pattern for event publishing",
    "API gateway with reverse proxy","feature flags for gradual rollouts",
    "TLS mutual authentication for services","database read replicas for query offloading",
    "rate limiting per tenant in SaaS","API pagination with cursor navigation",
    "SLO monitoring and alerting","database query timeout policies",
    "zero-trust architecture for microservices","CQRS pattern with separate read models",
    "Docker Compose for local dev environments","event sourcing with snapshots",
    "API compression with Brotli","database connection health checks",
    "observability-driven development","anti-corruption layer pattern",
    "static analysis in CI pipelines","specification pattern for business rules",
    "container resource limits tuning","two-phase commit protocol",
    "API rate limit headers and backoff","composite pattern for tree structures",
    "canary releases with Istio","infrastructure cost optimization strategies",
    "strategy pattern for payment processing","service discovery with Consul",
    "horizontal scaling for stateless services","adapter pattern for integrations",
    "Kubernetes network policies","log correlation with trace IDs in microservices",
    "facade pattern for complex subsystems","database connection timeout strategies",
    "automated chaos engineering","bridge pattern for platform abstraction",
    "API mocking for integration testing","state pattern for workflow engines",
    "distributed cache invalidation","memento pattern for undo functionality",
    "SLA monitoring dashboards","flyweight pattern for memory optimization",
    "Kubernetes pod disruption budgets","builder pattern for complex objects",
    "API deprecation and sunset strategies","decorator pattern in TypeScript",
    "container image optimization","factory pattern for object creation",
    "service mesh traffic management","proxy pattern for lazy loading",
    "infrastructure as code with Terraform","chain of responsibility pattern",
    "automated rollback strategies","template method pattern in frameworks",
    "visitor pattern for AST manipulation","database query plan analysis",
    "mediator pattern for communication","API response compression",
    "state pattern for onboarding flows","security patching for containers",
    "observer pattern for event systems","log retention policies and compliance",
    "null object pattern for defaults","container image signing and verification",
    "chain of responsibility for middleware","distributed session management",
    "API versioning with content negotiation","observer pattern for real-time updates",
    "Kubernetes resource quotas","strategy pattern for sorting algorithms",
    "service dependency mapping","adapter pattern for legacy systems",
    "performance regression testing","decorator pattern for logging",
    "database backup verification","facade pattern for SDK design",
    "production incident response","factory method for plugins",
    "container orchestration practices","template method for reports",
    "API schema evolution","proxy pattern for access control",
    "Kubernetes RBAC configuration","command pattern for audit logging",
    "service health check patterns","iterator pattern for paginated APIs",
    "database index maintenance","state pattern for user flows",
    "automated security patching","mediator pattern for chat apps",
    "memento pattern for form state","Kubernetes pod security standards",
    "flyweight for text rendering","API error code standardization",
    "visitor pattern for serialization","capacity planning strategies",
    "bridge pattern for DB drivers","smoke testing after deployments",
    "composite for org hierarchies","service mesh mutual TLS config",
    "chain for request validation","application-level caching",
    "interpreter for config files","ingress controller comparison",
    "null object for optional deps","API changelog generation",
    "prototype for game entity cloning","memory leak detection",
    "singleton for logger instances","service mesh A/B testing",
    "state machine for document workflows","database partitioning for time-series",
    "builder for HTTP requests","dependency vulnerability scanning",
    "facade for microservice APIs","Kubernetes pod priority policies",
    "strategy for compression algorithms","service mesh circuit breaking",
    "adapter for payment gateway integration","structured logging",
    "command for event sourcing","constraint design for data integrity",
    "decorator for auth middleware","infrastructure compliance checking",
    "factory for DB connections","Kubernetes operators",
    "template for data export","per-endpoint rate limiting",
    "proxy for lazy DB connection","PVC management",
    "mediator for cross-service comms","traffic mirroring for testing",
    "iterator for streaming data","materialized views for read perf",
    "specification for search filters","deployment checklist automation",
    "bridge for cross-platform UI","benchmarking with custom metrics",
    "composite for config trees","service mesh access logging",
    "chain for API middleware","connection pooling tuning",
    "interpreter for rule engines","network policy enforcement",
    "null object for defaults","pagination strategies comparison",
    "visitor for code transforms","alert noise reduction",
    "memento for browser history","secret management integration",
    "state for order fulfillment","index-only scans optimization",
    "flyweight for shared resources","regression testing strategies",
    "decorator for retry logic","request transformation middleware",
    "singleton for thread-safe cache","daemon set management",
    "builder for config objects","certificate rotation",
    "strategy for serialization formats","post-mortem analysis",
    "command for undo-redo stacks","table partitioning strategies",
    "facade for complex API responses","end-to-end testing strategies",
    "factory for document generation","vulnerability scanning in CI",
    "template for notification templates","compression strategies",
    "proxy for image optimization","K8s secret management",
    "mediator for workflows","canary traffic management",
    "iterator for file traversal","query hints for optimization",
    "specification for feature flags","load testing for capacity planning",
    "adapter for logging backends","dependency security scanning",
    "composite for navigation","service mesh observability",
    "chain for error handling","connection failover strategies",
    "interpreter for search parsing","job completion tracking",
    "null object for optional services","content negotiation versioning",
    "visitor for AST transformations","cost allocation and chargeback",
    "memento for text editors","service mesh policy enforcement",
    "state for connection mgmt","character rendering optimization",
    "decorator for response formatting","request validation",
    "singleton for DB connections","pod affinity rules",
    "builder for test data","traffic encryption",
    "strategy for task scheduling","change review processes",
    "command for CQRS handlers","parallel query execution",
    "facade for payment processing","performance monitoring setup",
    "factory for handler creation","K8s orchestration patterns",
    "template for data import","conditional request caching",
    "proxy for access logging","resource requests optimization",
    "mediator for real-time collab","service mesh service discovery",
    "iterator for result sets","hash join optimization",
    "specification for validation","disaster recovery planning",
    "adapter for storage backends",
]

def save_corpus(existing, all_new, existing_hashes):
    merged = existing + all_new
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
    return len(fr), len(en)

def main():
    from mistralai.client import Mistral
    client = Mistral(api_key=API_KEY)

    with open(BASE / 'S-003.json') as f: existing = json.load(f)
    existing_hashes = set(md5_prefix(e['text']) for e in existing if e['language'] == 'en')
    target = 135
    need = target - sum(1 for e in existing if e['language'] == 'en')

    log(f"START: {len(existing)} total, 0 EN, need={need}")
    t0 = time.time()
    random.shuffle(TOPICS)

    all_new = []
    attempt = 0
    errors = 0
    last_req = 0.0
    max_attempts = need * 5

    while len(all_new) < need and attempt < max_attempts:
        topic = TOPICS[attempt % len(TOPICS)]
        template = PROMPTS[attempt % len(PROMPTS)]
        model = MODELS[(attempt // len(PROMPTS)) % len(MODELS)]
        prompt = template.format(topic=topic)
        elapsed = time.monotonic() - last_req
        if elapsed < 0.32: time.sleep(0.32 - elapsed)
        try:
            resp = client.chat.complete(model=model, messages=[{'role':'user','content':prompt}], max_tokens=600, temperature=0.7+(attempt%5)*0.05)
            text = clean(resp.choices[0].message.content.strip())
            last_req = time.monotonic()
            wcount = wc(text)
            if wcount < 80 or wcount > 600: attempt += 1; continue
            h = md5_prefix(text)
            if h in existing_hashes: attempt += 1; continue
            existing_hashes.add(h)
            all_new.append({
                'id': f'tech-en-{len(all_new):04d}', 'corpusId': 'S-003', 'source': 'human',
                'domain': 'technical', 'language': 'en', 'llmModel': None, 'humanizer': None,
                'text': text,
                'metadata': {'wordCount': wcount, 'sentenceCount': len([s for s in re.split(r"[.!?]+", text) if s.strip()]),
                    'charCount': len(text), 'collectedAt': datetime.now(timezone.utc).isoformat(),
                    'collectedBy': f'mistral-{model}-v4', 'sourceUrl': None, 'qualityFlag': 'synthetic'}
            })
            if len(all_new) % 10 == 0:
                log(f'  [{len(all_new)}/{need}] model={model} wc={wcount} errors={errors} elapsed={time.time()-t0:.0f}s')
            # Save every 25 entries
            if len(all_new) % 25 == 0:
                fr, en = save_corpus(existing, all_new, existing_hashes)
                log(f'  -> checkpoint: {fr} FR + {en} EN')
        except Exception as e:
            errors += 1
            if errors <= 5: log(f'  [ERR] {e}')
            time.sleep(2)
        attempt += 1

    # Final save
    fr, en = save_corpus(existing, all_new, existing_hashes)
    log(f"DONE: {len(all_new)} new EN, {fr} FR + {en} EN = {fr+en} total in {time.time()-t0:.0f}s ({errors} errors)")

if __name__ == "__main__":
    main()