# HLD: AI Incident & Error Log Triage Engine

> **Purpose:** A fault-tolerant, backend-first observability and AI triage system that ingests high-volume production error logs, deduplicates/fingerprints spikes before calling an LLM, analyzes only unique incidents asynchronously, and streams actionable root-cause summaries in real time.

---

## 1. Problem Statement & Why the Naive Approach Fails

When a production service breaks (e.g., a database goes down), it can emit **50,000+ nearly identical error logs in 60 seconds**.

| Naive Approach | What Breaks in Production |
| --- | --- |
| Parse and call LLM inside the `POST /logs` HTTP request | Event loop blocks, requests time out, upstream services retry and amplify the outage. |
| Send every raw log line to an LLM API | Massive token bill, instant `429 Rate Limit` failures, unusable duplicate alerts. |
| Store raw stack traces straight into Postgres with no batching | Connection pool exhaustion and heavy write amplification during traffic spikes. |
| No retry/DLQ strategy | Temporary LLM outages silently drop critical production incidents. |

**Core Design Goal:** Keep ingestion ultra-fast and non-blocking, **collapse 50,000 raw errors into a handful of unique incidents** before spending a single LLM token, and process AI analysis asynchronously with full observability.

---

## 2. Requirements

### Functional Requirements
1. **Log Ingestion:** Accept single or batched structured error logs via API key–authenticated HTTP endpoints.
2. **Normalization & Fingerprinting:** Strip dynamic values (IDs, timestamps, IPs, line numbers) and hash stack traces to group identical errors.
3. **Deduplication & Spike Throttling:** Only trigger LLM triage on *new* incident fingerprints or *re-opened* / *escalating* incidents (cooldown window).
4. **Async AI Analysis:** Worker calls Groq/Gemini API with structured JSON output (root cause, severity `P0–P3`, likely component, suggested fix, confidence).
5. **Incident Lifecycle:** Support `OPEN`, `INVESTIGATING`, `RESOLVED`, and `IGNORED` states with occurrence counts and first/last-seen timestamps.
6. **Real-Time Alerts:** Push new incidents, spike alerts, and completed AI analyses to connected dashboards via Socket.IO.
7. **Manual Replay / DLQ Inspection:** Allow operators to inspect and re-queue failed AI triage jobs.

### Non-Functional Requirements (Targets to Validate with `k6`)
- **Ingestion latency:** `< 50 ms` p95 for `POST /v1/logs` (accepted asynchronously with `202 Accepted`).
- **Ingestion throughput:** Handle burst spikes of `500–2,000 logs/sec` locally on Docker Compose without dropping accepted events.
- **Cost efficiency:** `95%+` reduction in LLM calls during repeated error storms via fingerprinting + cooldown gating.
- **Reliability:** Zero lost triage jobs during transient LLM `429`/`5xx` failures (exponential backoff + DLQ).
- **Observability:** Full LLM trace logging (latency, tokens, estimated cost, prompt version) via Langfuse.

---

## 3. High-Level Architecture

```mermaid
flowchart TB
    subgraph Producers["Log Producers"]
        App1["Microservice A"]
        App2["Microservice B"]
        LoadGen["k6 Load Generator"]
    end

    subgraph Edge["Ingestion & Real-Time Layer"]
        API["Node.js / Express API (TypeScript)"]
        WS["Socket.IO Server (Redis Adapter)"]
    end

    subgraph Data["State & Queue Layer"]
        Redis[("Redis (Dedup Cache, Cooldown, Rate Limit)")]
        BullMQ[["BullMQ Queues (log-ingest, ai-triage, dlq)"]]
        PG[("PostgreSQL (Incidents, Log Samples, Projects)")]
    end

    subgraph Workers["Background Workers"]
        IngestW["Ingest & Fingerprint Worker"]
        AIW["AI Triage Worker (Concurrency Controlled)"]
    end

    subgraph External["External AI & Observability"]
        LLM["Groq / Gemini API"]
        LF["Langfuse (Tracing, Tokens, Latency)"]
    end

    UI["Minimal Incident Dashboard (React)"]

    App1 & App2 & LoadGen -->|"POST /v1/logs (API Key)"| API
    API -->|"Validate + Rate Limit"| Redis
    API -->|"Enqueue Raw Batch (202 Accepted)"| BullMQ

    BullMQ -->|"Consume log-ingest"| IngestW
    IngestW -->|"Check/Increment Fingerprint + Cooldown"| Redis
    IngestW -->|"Upsert Incident & Store Sample"| PG
    IngestW -->|"Enqueue ONLY New/Escalating Incidents"| BullMQ
    IngestW -->|"Publish incident:updated"| WS

    BullMQ -->|"Consume ai-triage"| AIW
    AIW -->|"Structured Triage Prompt"| LLM
    AIW -->|"Trace Request / Tokens / Cost"| LF
    AIW -->|"Save Root Cause + Severity"| PG
    AIW -->|"On Permanent Failure"| BullMQ
    AIW -->|"Publish incident:analyzed"| WS

    WS -->|"Live Incident Stream"| UI
    UI -->|"GET /v1/incidents, PATCH status"| API
```

---

## 4. End-to-End Flows

### 4.1 Normal Ingestion + First-Time Incident Flow

```mermaid
sequenceDiagram
    participant Svc as Client Service
    participant API as Ingest API
    participant Q as BullMQ / Redis
    participant IW as Ingest Worker
    participant DB as PostgreSQL
    participant AW as AI Triage Worker
    participant LLM as Groq / Gemini
    participant WS as Socket.IO UI

    Svc->>API: POST /v1/logs (batch of 100 errors)
    API->>API: Auth API Key + Zod schema validation
    API->>Q: Add job to log-ingest queue
    API-->>Svc: 202 Accepted (batchId)

    Q->>IW: Deliver batch
    loop Each error log
        IW->>IW: Normalize message + stack trace -> SHA-256 fingerprint
        IW->>Q: Redis atomic check (seen? cooldown?)
    end
    IW->>DB: Bulk upsert incidents + increment counts
    IW->>WS: Emit incident:updated (live counter)
    IW->>Q: Enqueue ai-triage job (only unique/new fingerprints)

    Q->>AW: Deliver incidentId + sample stack trace
    AW->>LLM: Call LLM with strict JSON schema
    LLM-->>AW: { severity, rootCause, suggestedFix, component }
    AW->>DB: Update incident.ai_analysis + status
    AW->>WS: Emit incident:analyzed
```

### 4.2 Error Storm (Deduplication) Flow
1. `50,000` logs arrive with the same `ECONNREFUSED 10.0.0.5:5432` stack trace.
2. Fingerprinting strips the dynamic IP/timestamp/requestId and produces **1** SHA-256 hash.
3. Redis tracks `fp:<projectId>:<hash>` with a TTL cooldown (e.g., `15 min`) and atomic counter (`INCRBY`).
4. Postgres is updated in **batched upserts** rather than 50,000 individual `INSERT`s.
5. Only **1** `ai-triage` job is enqueued for the initial occurrence (plus optional re-triage if spike crosses a threshold like `1000x` or incident was previously `RESOLVED`).

---

## 5. Core Component Design

### 5.1 Fingerprinting Engine
Deterministically normalizes logs so identical errors group accurately:
- Lowercase & strip ANSI codes.
- Replace dynamic tokens via regex:
  - UUIDs → `<UUID>`
  - Numbers / IDs / ports → `<NUM>`
  - ISO timestamps → `<TS>`
  - IPv4/IPv6 addresses → `<IP>`
  - Email addresses → `<EMAIL>`
- Take top `N` relevant stack frames (ignoring `node_modules` internal frames).
- Compute `fingerprint = sha256(projectId + service + errorType + normalizedMessage + topFrames)`.

### 5.2 BullMQ Queues & Backpressure
| Queue | Purpose | Concurrency | Retry Policy |
| --- | --- | --- | --- |
| `log-ingest` | Process raw log batches, fingerprint, upsert Postgres | High (`8–16`) | 3 retries, exponential backoff (`1s, 2s, 4s`) |
| `ai-triage` | Call LLM API with structured output + save trace | Low/Controlled (`2–4` to respect LLM RPM) | 5 retries, exponential backoff + jitter (`2s → 32s`) |
| `ai-triage-dlq` | Dead-letter storage for exhausted/poison jobs | Manual replay | Alert operator via Socket.IO |

### 5.3 Structured AI Output & Safety
- Use strict JSON schema validation (Zod) on the LLM response before writing to Postgres.
- Redact secrets/PII (API keys, Bearer tokens, emails, auth headers) in a sanitizer step **before** sending any stack trace to the external LLM.
- Record **prompt version, model name, latency, input/output tokens, and estimated USD cost** in Langfuse.
- Fallback model routing: if primary model (`Groq`) returns persistent `429`/`5xx`, route to secondary (`Gemini`) before sending to DLQ.

---

## 6. Data Model

### PostgreSQL Schema

```sql
CREATE TABLE projects (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            TEXT NOT NULL,
    api_key_hash    TEXT NOT NULL UNIQUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE incidents (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id          UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    fingerprint         CHAR(64) NOT NULL,
    service_name        TEXT NOT NULL,
    error_type          TEXT NOT NULL,
    normalized_message  TEXT NOT NULL,
    status              TEXT NOT NULL DEFAULT 'OPEN'
                        CHECK (status IN ('OPEN', 'INVESTIGATING', 'RESOLVED', 'IGNORED')),
    severity            TEXT CHECK (severity IN ('P0', 'P1', 'P2', 'P3')),
    occurrence_count    BIGINT NOT NULL DEFAULT 1,
    first_seen_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_seen_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    ai_status           TEXT NOT NULL DEFAULT 'PENDING'
                        CHECK (ai_status IN ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED')),
    ai_summary          JSONB, -- { rootCause, likelyComponent, suggestedFix, confidence }
    ai_model            TEXT,
    UNIQUE (project_id, fingerprint)
);

CREATE INDEX idx_incidents_project_status ON incidents(project_id, status, last_seen_at DESC);
CREATE INDEX idx_incidents_severity ON incidents(project_id, severity) WHERE status = 'OPEN';

CREATE TABLE log_samples (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id     UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    raw_message     TEXT NOT NULL,
    stack_trace     TEXT,
    metadata        JSONB,
    occurred_at     TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Keep only bounded samples per incident (e.g., last 10) for storage efficiency
CREATE INDEX idx_log_samples_incident ON log_samples(incident_id, created_at DESC);
```

### Redis Key Design
| Key Pattern | Type | TTL | Purpose |
| --- | --- | --- | --- |
| `fp:triage:<projectId>:<hash>` | String (`"1"`) | `15m` | Cooldown gate to prevent duplicate LLM triage calls |
| `fp:count:<projectId>:<hash>` | Counter | `5m` | Spike counter for threshold-based escalation alerts |
| `rl:project:<projectId>` | Sliding window / Token bucket | `60s` | Per-project ingestion rate limiting |

---

## 7. API Contracts

### Ingest Logs
`POST /v1/logs`  
Headers: `x-api-key: <project_api_key>`

Request:
```json
{
  "service": "billing-api",
  "logs": [
    {
      "level": "error",
      "errorType": "ConnectionError",
      "message": "connect ECONNREFUSED 10.0.0.5:5432",
      "stackTrace": "Error: connect ECONNREFUSED...",
      "metadata": { "requestId": "req_123", "route": "/pay" },
      "occurredAt": "2026-12-22T00:00:00Z"
    }
  ]
}
```
Response (`202 Accepted`):
```json
{ "batchId": "job_8f2a9c", "accepted": 1, "status": "queued" }
```

### Other Key Endpoints
- `GET /v1/incidents?status=OPEN&severity=P0&limit=20&cursor=...` — Cursor-paginated incidents list.
- `GET /v1/incidents/:id` — Incident details, AI triage analysis, and recent sample stack traces.
- `PATCH /v1/incidents/:id/status` — Update lifecycle state (`OPEN` / `INVESTIGATING` / `RESOLVED` / `IGNORED`).
- `GET /v1/admin/dlq` — List failed `ai-triage` jobs with error reasons.
- `POST /v1/admin/dlq/:jobId/replay` — Re-enqueue a dead-letter job.
- `GET /health/ready` — Readiness probe checking Postgres + Redis connectivity.

---

## 8. Failure Modes & Resilience Matrix

| Failure | Detection | Mitigation |
| --- | --- | --- |
| LLM `429 Rate Limit` | BullMQ worker error handler | Exponential backoff + jitter, capped concurrency, fallback to secondary provider |
| LLM returns invalid JSON | Zod schema parse error | 1 strict "repair" retry with format instructions; otherwise fail to DLQ |
| Duplicate burst spike | Redis fingerprint lock + cooldown | `SET key 1 NX EX 900` guarantees only 1 triage job per window |
| Redis temporarily down | Health check + circuit breaker | Return `503 Service Unavailable` with `Retry-After` so producers buffer safely |
| Postgres slow during spike | Bulk `INSERT ... ON CONFLICT` | Aggregate counts per batch in worker memory before writing to DB |
| Sensitive tokens in stack trace | Pre-LLM regex sanitizer | Strip secrets/emails/keys before leaving internal network |

---

## 9. Performance Testing & Flamegraph Plan

1. **Benchmark Tool:** `k6` sending bursts of 100-log batches (`50`, `200`, `500` VUs) with a mix of `90%` duplicate fingerprints and `10%` unique errors.
2. **Flamegraph Capture:** Run API and Ingest Worker under `node --prof` or `0x` / `clinic flame`.
3. **Bottlenecks to Hunt & Optimize:**
   - Catastrophic regex backtracking during log normalization.
   - Synchronous `JSON.stringify` / excessive object cloning per log.
   - Per-log Postgres round-trips instead of batched `ON CONFLICT` upserts.
   - Unbounded Redis round-trips instead of Redis pipelining (`MULTI`/pipeline).
4. **Metrics to Record in README (Before vs. After):**
   - `p95` and `p99` ingestion latency (`ms`)
   - Peak sustained `logs/sec`
   - Deduplication ratio (`raw logs / LLM calls`)
   - Event-loop lag (`ms`) and memory usage (`MB`)

---

## 10. Deployment & CI/CD

- **Docker Compose Services:**
  - `api` (stateless — scalable to multiple replicas)
  - `ingest-worker` (CPU/IO tuned concurrency)
  - `ai-worker` (rate-limit tuned concurrency)
  - `postgres` (with persistent volume + healthcheck)
  - `redis` (AOF enabled for queue durability)
- **GitHub Actions Pipeline:**
  1. TypeScript typecheck & ESLint
  2. Unit tests (fingerprinting determinism, PII redaction, Zod schema validation)
  3. Integration tests (API → Redis/BullMQ → Worker → Postgres with service containers)
  4. Docker image build & cache check

---

## 11. Build Roadmap (Step-by-Step)

1. **Phase 1 — Core Ingestion:** Express + TS API, Zod validation, Postgres schema, Docker Compose (`api`, `postgres`, `redis`).
2. **Phase 2 — Queue + Deduplication:** BullMQ `log-ingest` worker, normalization/fingerprinting, Redis cooldown gate, batched Postgres upsert.
3. **Phase 3 — AI Triage:** `ai-triage` worker calling Groq/Gemini with strict JSON output, PII sanitizer, Langfuse tracing, retries + DLQ replay endpoint.
4. **Phase 4 — Live UI & Auth:** Minimal React dashboard with Socket.IO live incident feed and API-key management.
5. **Phase 5 — Load Test & Proof:** `k6` storm simulation, Flamegraph capture, optimization commit, README with HLD diagram and real before/after numbers.

---

## 12. Resume Bullet Template (Fill in Real Measured Numbers)

> - Built an **AI Incident & Error Log Triage Engine** (Node.js, TypeScript, PostgreSQL, Redis, BullMQ) that fingerprints and deduplicates error storms before invoking LLMs, cutting redundant AI calls by **[X%]** during simulated **[N]-log/min** spikes.
> - Engineered fault-tolerant async ingestion and AI triage pipelines with exponential backoff, PII redaction, Langfuse tracing, and dead-letter replay, plus live incident updates via Socket.IO.
> - Load-tested with `k6` and profiled with Flamegraphs to eliminate **[specific bottleneck]**, improving ingestion p95 latency from **[before]ms** to **[after]ms**; containerized with Docker Compose and automated via GitHub Actions CI.
