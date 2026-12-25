# HLD: Async RAG Document Ingestion & Query Platform

> **Purpose:** A fault-tolerant, backend-first Retrieval-Augmented Generation (RAG) platform that ingests large documents asynchronously without blocking HTTP requests, survives LLM/embedding rate limits with partial retries and idempotency, streams live processing progress, and answers questions with verified source citations.

---

## 1. Problem Statement & Why the Naive Approach Fails

Most beginner RAG projects are a single Express route: *upload PDF → parse → chunk → embed → store → return 200*.

| Naive Approach | What Breaks in Production |
| --- | --- |
| Parse PDFs & call embedding API inside the HTTP request | Node.js event loop blocks, connections time out on large files, concurrent uploads crash memory. |
| Embedding API returns `429 Rate Limit` on chunk #80 of 100 | The entire upload fails and restarts from chunk #1, wasting time and money. |
| User double-clicks "Upload" or uploads the same PDF twice | Duplicate chunks pollute vector search and double the embedding API cost. |
| No progress visibility | Users stare at a spinning loader for 60 seconds and re-submit. |
| No tracing or evaluation | You can't tell whether bad answers came from poor chunking, bad retrieval, or LLM hallucination. |

**Core Design Goal:** Keep the API fast and non-blocking, make ingestion **resumable, idempotent, and rate-limit safe**, stream real-time progress per document, and return grounded answers with exact page/chunk citations.

---

## 2. Requirements

### Functional Requirements
1. **Async Document Upload:** Accept PDF / Markdown / TXT uploads, verify file hash for deduplication, persist metadata, and return `202 Accepted` immediately.
2. **Staged Background Pipeline:** Split processing into trackable stages: `QUEUED → PARSING → CHUNKING → EMBEDDING → INDEXED` (or `FAILED`).
3. **Chunk-Level Idempotency & Partial Retries:** Only embed chunks that haven't been successfully indexed yet, so a retry on chunk #80 never re-embeds chunks #1–#79.
4. **Vector Indexing & Retrieval:** Store embeddings + metadata (`documentId`, `page`, `chunkIndex`, `tenantId`) in Pinecone with tenant/document filtering.
5. **Grounded RAG Querying:** Retrieve top-`k` relevant chunks, construct a cited prompt, call Groq/Gemini, and return the answer + exact source citations (page number + excerpt).
6. **Live Progress Streaming:** Push real-time percentage and stage transitions via Socket.IO.
7. **Deletion & Cleanup:** Deleting a document cleanly removes vectors from Pinecone, rows from Postgres, and the file from storage.

### Non-Functional Requirements (Targets to Validate with `k6`)
- **Upload API latency:** `< 150 ms` p95 (`202 Accepted` returned immediately after staging file + DB row).
- **Concurrency:** Process multiple large PDFs simultaneously in worker processes with bounded memory (`stream` / controlled batch size).
- **Query latency:** `< 2.5 s` p95 end-to-end (embedding query + Pinecone lookup + LLM generation).
- **Reliability:** Zero duplicate vectors on retried jobs; failed chunks land in DLQ after max retries with replay support.
- **Observability:** Trace retrieval latency, retrieved scores, token usage, and answer latency in Langfuse.

---

## 3. High-Level Architecture

```mermaid
flowchart TB
    subgraph Client["Client"]
        UI["Minimal Upload & Q&A UI (React)"]
        LoadGen["k6 Load Generator"]
    end

    subgraph Edge["API & Real-Time Layer"]
        API["Node.js / Express API (TypeScript)"]
        WS["Socket.IO Server (Redis Adapter)"]
    end

    subgraph Storage["Storage, State & Queues"]
        ObjStore[("Object Storage (Local Volume / S3-compatible MinIO)")]
        PG[("PostgreSQL (Documents, Chunks, Jobs, Query Logs)")]
        Redis[("Redis (Progress Cache, Query Cache, Rate Limit)")]
        BullMQ[["BullMQ Queues (doc-parse, chunk-embed, dlq)"]]
        VectorDB[("Pinecone (Embeddings + Metadata)")]
    end

    subgraph Workers["Background Workers"]
        ParseW["Parse & Chunk Worker"]
        EmbedW["Embedding Worker (Rate-Limit Controlled)"]
    end

    subgraph AI["AI & Observability"]
        EmbedAPI["Embedding Model API"]
        LLM["Groq / Gemini API"]
        LF["Langfuse (RAG Traces, Tokens, Cost)"]
    end

    UI & LoadGen -->|"POST /v1/documents"| API
    API -->|"Stream File + SHA-256 Hash"| ObjStore
    API -->|"Check Hash / Create Job"| PG
    API -->|"Enqueue doc-parse (202 Accepted)"| BullMQ

    BullMQ -->|"Consume doc-parse"| ParseW
    ParseW -->|"Read File"| ObjStore
    ParseW -->|"Write Pending Chunks (idempotent)"| PG
    ParseW -->|"Fan-out chunk batches"| BullMQ
    ParseW -->|"Publish doc:progress"| WS

    BullMQ -->|"Consume chunk-embed"| EmbedW
    EmbedW -->|"Generate Vectors (batched)"| EmbedAPI
    EmbedW -->|"Upsert Deterministic Vector IDs"| VectorDB
    EmbedW -->|"Mark Chunks INDEXED + Update %"| PG
    EmbedW -->|"Publish doc:progress"| WS

    UI -->|"POST /v1/query"| API
    API -->|"Check Query Cache"| Redis
    API -->|"Embed Question"| EmbedAPI
    API -->|"Top-K Vector Search (filtered)"| VectorDB
    API -->|"Grounded Prompt + Citations"| LLM
    API -->|"Trace Retrieval + Generation"| LF
    API -->|"Save Query History"| PG

    WS -->|"Live Progress Bar"| UI
```

---

## 4. End-to-End Flows

### 4.1 Fault-Tolerant Async Ingestion Flow

```mermaid
sequenceDiagram
    participant U as User
    participant API as Express API
    participant OS as Object Storage
    participant DB as PostgreSQL
    participant Q as BullMQ / Redis
    participant PW as Parse Worker
    participant EW as Embed Worker
    participant PC as Pinecone
    participant WS as Socket.IO

    U->>API: POST /v1/documents (PDF)
    API->>OS: Stream upload + compute SHA-256
    API->>DB: Lookup (tenant_id, file_hash)
    alt Already indexed
        API-->>U: 200 OK (existing documentId, deduplicated: true)
    else New document
        API->>DB: Insert document (status = QUEUED)
        API->>Q: Enqueue doc-parse job
        API-->>U: 202 Accepted (documentId, status: QUEUED)
    end

    Q->>PW: Consume doc-parse
    PW->>OS: Read PDF + extract text page-by-page
    PW->>PW: Recursive chunking (size + overlap) + chunk_hash
    PW->>DB: Bulk insert chunks (status = PENDING)
    PW->>Q: Enqueue chunk-embed batch jobs (e.g., 20 chunks/job)
    PW->>WS: Emit progress (CHUNKING -> EMBEDDING)

    loop Each chunk batch
        Q->>EW: Consume chunk-embed
        EW->>DB: Skip chunks already INDEXED
        EW->>PC: Upsert vectors with deterministic ID (docId:chunkIndex)
        EW->>DB: Mark batch INDEXED + increment indexed_chunks
        EW->>WS: Emit progress (e.g., 45%, 80%, 100%)
    end
```

### 4.2 Grounded RAG Query Flow
1. User sends `POST /v1/query` with `{ question, documentIds?, topK }`.
2. Optional Redis lookup for exact normalized query cache (scoped by `tenantId` + `documentIds`).
3. Embed the user's question using the same embedding model used at ingestion.
4. Query Pinecone with metadata filter (`{ tenant_id, document_id: { $in: ... } }`).
5. Apply **minimum similarity threshold** — if no chunk meets the threshold, return an honest *"Not found in the provided documents"* instead of hallucinating.
6. Construct prompt with numbered context blocks `[1]`, `[2]`, ... instructing the LLM to cite exact sources.
7. Trace retrieval hits, similarity scores, tokens, and latency to **Langfuse**.
8. Return `{ answer, citations: [{ documentId, fileName, page, excerpt, score }] }`.

---

## 5. Key Design Decisions & Tradeoffs

### 5.1 Two-Stage Queue (`doc-parse` vs. `chunk-embed`)
- **Why split them?** PDF parsing is CPU/memory-heavy, while embedding is network I/O and strictly rate-limited by external APIs.
- Separating workers lets you scale concurrency independently: e.g., `2` parse workers (protect memory) and `4` rate-limited embed workers (protect API quota).

### 5.2 Deterministic Vector IDs (Idempotency)
- Every vector in Pinecone uses ID format: `<documentId>:<chunkIndex>`.
- Re-running a failed job **overwrites** the exact same vector ID instead of creating duplicate entries — making retries 100% safe.

### 5.3 Chunking Strategy
- Page-aware recursive splitting (e.g., `~500–800` tokens per chunk, `~100` token overlap) so context isn't sliced mid-sentence.
- Preserve `pageNumber`, `sectionHeading`, and `chunkIndex` in both Postgres and Pinecone metadata for accurate citations.

### 5.4 Failure Handling
| Failure | Mitigation |
| --- | --- |
| Same PDF uploaded twice | `UNIQUE(tenant_id, file_hash)` check returns existing document immediately |
| Embedding API returns `429` mid-document | Batch job retries with exponential backoff + jitter; already-indexed batches stay done |
| Corrupt/encrypted PDF | Fail fast in `doc-parse`, mark document `FAILED` with clear user-facing error reason |
| LLM hallucinates unsupported answer | Similarity score threshold + strict citation prompt + "I don't know" fallback |
| Document deleted mid-indexing | Workers check `document.status !== 'DELETING'` before writing vectors; cleanup removes orphan vectors |
| Poison batch exhausts retries | Sent to `dlq` queue with admin replay endpoint |

---

## 6. Data Model

### PostgreSQL Schema

```sql
CREATE TABLE documents (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL,
    file_name       TEXT NOT NULL,
    storage_key     TEXT NOT NULL,
    mime_type       TEXT NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    file_hash       CHAR(64) NOT NULL,
    status          TEXT NOT NULL DEFAULT 'QUEUED'
                    CHECK (status IN ('QUEUED', 'PARSING', 'CHUNKING', 'EMBEDDING', 'INDEXED', 'FAILED', 'DELETING')),
    total_chunks    INT NOT NULL DEFAULT 0,
    indexed_chunks  INT NOT NULL DEFAULT 0,
    error_message   TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, file_hash)
);

CREATE INDEX idx_documents_tenant_status ON documents(tenant_id, status, created_at DESC);

CREATE TABLE document_chunks (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id     UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    chunk_index     INT NOT NULL,
    page_number     INT,
    content         TEXT NOT NULL,
    token_count     INT NOT NULL,
    chunk_hash      CHAR(64) NOT NULL,
    vector_id       TEXT NOT NULL UNIQUE, -- "<documentId>:<chunkIndex>"
    status          TEXT NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN ('PENDING', 'INDEXED', 'FAILED')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (document_id, chunk_index)
);

CREATE INDEX idx_chunks_doc_status ON document_chunks(document_id, status);

CREATE TABLE query_logs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL,
    question            TEXT NOT NULL,
    answer              TEXT NOT NULL,
    citations           JSONB NOT NULL,
    retrieval_ms        INT,
    generation_ms       INT,
    top_score           REAL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### Redis Key Design
| Key Pattern | Type | TTL | Purpose |
| --- | --- | --- | --- |
| `doc:progress:<docId>` | Hash (`status, done, total`) | `1h` | Fast progress reads without hammering Postgres |
| `qcache:<tenantId>:<hash>` | JSON string | `10m` | Optional exact-match RAG query cache |
| `rl:embed:global` | Rate limiter bucket | `60s` | Protect external embedding API quota across workers |

---

## 7. API Contracts

### Upload Document
`POST /v1/documents` (`multipart/form-data`, field: `file`)

Response (`202 Accepted`):
```json
{
  "documentId": "doc_7f91c2",
  "status": "QUEUED",
  "deduplicated": false
}
```

### Query Documents
`POST /v1/query`

Request:
```json
{
  "question": "What is the refund window for annual plans?",
  "documentIds": ["doc_7f91c2"],
  "topK": 5
}
```

Response (`200 OK`):
```json
{
  "answer": "Annual plans can be refunded within 30 days of purchase [1].",
  "citations": [
    {
      "documentId": "doc_7f91c2",
      "fileName": "refund-policy.pdf",
      "page": 4,
      "excerpt": "Customers on annual billing may request a full refund within 30 calendar days...",
      "score": 0.87
    }
  ],
  "latencyMs": { "retrieval": 180, "generation": 920 }
}
```

### Other Key Endpoints
- `GET /v1/documents` — List tenant documents with status and progress `%`.
- `GET /v1/documents/:id` — Document details, chunk summary, and failure reason if any.
- `POST /v1/documents/:id/retry` — Re-enqueue only `PENDING`/`FAILED` chunks.
- `DELETE /v1/documents/:id` — Soft-mark `DELETING`, purge Pinecone vectors, storage object, and DB rows.
- `GET /v1/admin/dlq` / `POST /v1/admin/dlq/:jobId/replay` — Inspect & replay failed jobs.
- `GET /health/ready` — Readiness probe checking Postgres, Redis, and storage.

---

## 8. Performance Testing & Flamegraph Plan

1. **Benchmark Scenarios (`k6`):**
   - **Concurrent uploads:** 20–50 simultaneous PDF uploads → verify upload API stays responsive while workers process in background.
   - **Duplicate flood:** Upload the same PDF 50 times → verify `1` indexing pipeline runs and `49` return deduplicated.
   - **Query load:** Concurrent `POST /v1/query` requests → measure `p95` latency split between retrieval and LLM generation.
2. **Flamegraph Capture:** Run `api` and `parse-worker` with `node --prof` or `0x` / `clinic flame`.
3. **Bottlenecks to Hunt & Optimize:**
   - Synchronous PDF buffer loading causing high RSS memory spikes (switch to streaming / worker isolation).
   - Unbatched Postgres chunk inserts (switch to multi-row bulk `INSERT`).
   - Redundant DB status polling (serve progress from Redis + push via Socket.IO).
4. **Metrics to Record in README (Before vs. After):**
   - Upload API `p95` latency (`ms`)
   - Indexing throughput (`pages/sec` or `chunks/sec`)
   - Peak memory usage during concurrent uploads (`MB`)
   - End-to-end query `p95` latency (`ms`)

---

## 9. Deployment & CI/CD

- **Docker Compose Services:**
  - `api` (stateless REST + Socket.IO server)
  - `parse-worker` (CPU/memory-limited worker)
  - `embed-worker` (rate-limit-aware worker)
  - `postgres` (metadata & chunks)
  - `redis` (BullMQ queues + progress cache)
  - `minio` *(optional)* — S3-compatible local object storage so it mirrors production AWS S3
- **GitHub Actions Pipeline:**
  1. TypeScript typecheck & ESLint
  2. Unit tests (SHA-256 dedup, chunker overlap/boundaries, vector ID determinism, prompt citation parser)
  3. Integration tests (upload → parse → mocked embed → query with Postgres + Redis service containers)
  4. Docker image build check

---

## 10. Build Roadmap (Step-by-Step)

1. **Phase 1 — Upload & Storage:** Express + TS API, streaming upload, SHA-256 dedup, Postgres schema, Docker Compose.
2. **Phase 2 — Parse & Chunk Worker:** BullMQ `doc-parse` queue, page-aware chunker, bulk Postgres insert, Socket.IO progress updates.
3. **Phase 3 — Embed & Index Worker:** BullMQ `chunk-embed` queue, deterministic Pinecone vector IDs, retries + backoff, partial-retry endpoint, DLQ.
4. **Phase 4 — Grounded RAG Query:** `POST /v1/query`, metadata filtering, score threshold, cited LLM answer, Langfuse tracing.
5. **Phase 5 — Load Test & Proof:** `k6` concurrent upload test, Flamegraph capture, optimization commit, README with HLD diagram and real before/after numbers.

---

## 11. Resume Bullet Template (Fill in Real Measured Numbers)

> - Built an **Async RAG Document Ingestion & Query Platform** (Node.js, TypeScript, PostgreSQL, Redis, BullMQ, Pinecone) with a two-stage pipeline (`doc-parse` and rate-limited `chunk-embed` workers), enabling idempotent retries and real-time Socket.IO progress tracking.
> - Implemented SHA-256 file deduplication, deterministic vector IDs, cited RAG responses with similarity thresholds, and Langfuse tracing for retrieval/generation observability.
> - Load-tested concurrent uploads with `k6` and profiled with Flamegraphs to fix **[specific bottleneck]**, keeping upload API p95 latency under **[X]ms**; containerized with Docker Compose and verified via GitHub Actions CI.
