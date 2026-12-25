# 🚀 Backend Performance Engineering & System Design Roadmap
**Target Goal:** 1 YoE (₹1.44 LPA) ➡️ Mid-Level Backend / Performance Engineer (**₹12–15 LPA**)  
**Core Stack:** Node.js, PostgreSQL, Redis, BullMQ, RabbitMQ, Apache Kafka, System Design (HLD & LLD)

---

## 📊 Progress Tracker

- **Phase 1: Node.js Internals & Performance Engineering** — `[COMPLETED: 100% ✅]`
  - [x] **Module 1 (Part 1):** Latency Intuition & Percentiles (p50, p95, p99 vs. Average)
  - [x] **Module 1 (Part 2):** Hands-on Benchmark (Healthy Baseline with Autocannon)
  - [x] **Module 1 (Part 3):** Breaking it with Event Loop Freeze (Head-of-Line Blocking)
  - [x] **Module 1 (Part 4):** Fixing it with Non-blocking Asynchronous Code
  - [x] **Module 1 (Part 5):** Tail Latency Amplification (`Promise.all` Fan-Out), Timeout/Fallback Fix & In-App `process.hrtime.bigint()`
  - [x] **Module 2:** The Event Loop Phases & Libuv Thread Pool (`UV_THREADPOOL_SIZE`)
  - [x] **Module 3:** Load Testing & Profiling with Autocannon & Flamegraphs (Speedscope / DevTools)
  - [x] **Module 4:** V8 Memory Management, Garbage Collection & Node.js Streams vs. Buffers
- **Phase 2: Database Performance, Cost Optimization & Caching** — `[Up Next 🚀]`
- **Phase 3: Asynchronous Queues & Event Streaming** — `[Not Started]`
- **Phase 4: High-Level System Design (HLD) & Real-World Architectures** — `[Not Started]`
- **Phase 5: The 12–15 LPA Interview Playbook** — `[Not Started]`

---

## Phase 1: Node.js Internals & Low-Level Performance (LLD)

### Module 1: Latency, Percentiles & Observability *(Current)*
* **Concepts:** Average vs. p50, p95, p99; Tail Latency Amplification across backend queries; High-precision timing with `process.hrtime.bigint()` vs. `Date.now()`.
* **Hands-on Experiments:**
  * [x] Baseline HTTP server load-tested with `autocannon` (15k+ req/sec, p50=2ms, p99=8ms).
  * [x] Intentionally freezing the single thread with `blockCpu(100)` (throughput dropped 95%, p99 exploded to 303ms).
  * [x] Fixing with non-blocking async architecture (throughput recovered to 17k+ req/sec, p99 down to 45ms).
  * [ ] Fan-out simulation with `Promise.all()` to observe tail latency compounding across 5 queries.
* **Interview Trap:** *"Our individual database queries show p99 < 10ms, but our API endpoint p99 is 400ms. Why?"*

### Module 2: The Event Loop Phases & Libuv Thread Pool
* **Concepts:** 
  * The 6 Event Loop phases: Timers (`setTimeout`) ➡️ Pending Callbacks (I/O) ➡️ Idle/Prepare ➡️ Poll (incoming connections/data) ➡️ Check (`setImmediate`) ➡️ Close Callbacks.
  * Microtask Queue priority: `process.nextTick` vs. `Promise.then` (and how `nextTick` can starve I/O).
  * Libuv Thread Pool: What actually runs off-thread (`UV_THREADPOOL_SIZE = 4` default: crypto, fs, zlib, DNS lookups).
* **Hands-on Experiment:** Starving the Event Loop using `process.nextTick` recursion, and tuning `UV_THREADPOOL_SIZE` to double throughput for `crypto.pbkdf2` / `bcrypt`.

### Module 3: Load Testing & Profiling Tools
* **Concepts:** Warm-up phases, connection saturation, CPU vs. I/O bottlenecks.
* **Tools:** `autocannon` (load testing), `clinic.js` (Doctor, Flame, Bubbleprof).
* **Hands-on Experiment:** Generating a real Flamegraph of a slow endpoint, inspecting the hot red call stack in a browser, and optimizing the offending function.

### Module 4: Memory Management, V8 Garbage Collection & Streams
* **Concepts:** V8 Heap structure (New Space / Semi-Space vs. Old Space); GC algorithms (Scavenge vs. Mark-Sweep-Compact); GC pause latency spikes.
* **Memory Limits:** The ~1.4GB default heap limit and why `fs.readFile` on large files crashes concurrent production servers with Out-of-Memory (OOM).
* **Hands-on Experiment:** Creating an intentional closure memory leak, capturing a Chrome DevTools Heap Snapshot, identifying retained objects, and converting a buffered endpoint to Node.js Streams (`pipe()`).

---

## Phase 2: Database Performance, Cost Efficiency & Caching (PostgreSQL & Redis)

### Module 5: PostgreSQL Query Profiling & Indexing
* **Concepts:** Disk page reads, Sequential Scans vs. Index Scans, Index Only Scans.
* **Tools & Analysis:** Running `EXPLAIN (ANALYZE, BUFFERS)`.
* **Index Engineering:** B-Tree, Composite Indexes (Leftmost Prefix Rule), Partial Indexes, GIN Indexes for JSONB.
* **The N+1 Problem:** Why ORMs (Prisma, TypeORM) silently generate 1,001 queries for 1,000 records, and how to fix with joins/data loaders.
* **Hands-on Experiment:** Seed 1,000,000 rows in Postgres, run a slow 800ms query, analyze the query plan with `EXPLAIN ANALYZE`, add a composite index, and drop latency to **1ms**.

### Module 5.5: The Pragmatic Postgres Stack (Cost-Saving Architecture)
* **The Senior Mindset:** How to maximize the PostgreSQL instance you already pay for before spending \$500+/mo on Redis/RabbitMQ/Elasticsearch.
* **PostgreSQL as a Transactional Queue:**
  * Building zero-cost, ACID-compliant background job processing with `SELECT ... FOR UPDATE SKIP LOCKED`.
  * Why it eliminates race conditions between multiple workers without double-billing or dropped jobs.
* **PostgreSQL as Pub/Sub:**
  * Using native `LISTEN` and `NOTIFY` for real-time events.
* **PostgreSQL for Search:**
  * Using `tsvector` and `tsquery` with GIN indexes instead of provisioning an Elasticsearch cluster.
* **The Inflection Point:** Knowing the exact threshold (e.g. >1,000 jobs/sec, autovacuum bloat, write IOPS) when it is time to upgrade to BullMQ/RabbitMQ.

### Module 6: Connection Pooling & Concurrency
* **Concepts:** TCP handshake cost, PostgreSQL process-per-connection model, connection pool exhaustion.
* **Tools:** `pg-pool` tuning (min, max, idleTimeout), PgBouncer.
* **Concurrency Control:** Pessimistic locking (`FOR UPDATE`) vs. Optimistic locking (version columns); Deadlock detection and resolution.
* **Hands-on Experiment:** Run 100 concurrent requests against an unpooled Postgres instance to observe connection failure, configure a tuned pool, and benchmark the throughput.

### Module 7: In-Memory Caching & Distributed Primitives (Redis)
* **Caching Patterns:** Cache-Aside (Lazy Loading), Write-Through, Write-Behind.
* **Production Hazards:**
  * **Cache Stampede (Dogpile Effect):** What happens when a hot key expires and 10,000 requests hit the database simultaneously.
  * **Cache Penetration & Bloom Filters.**
* **Distributed Primitives:** Redis Distributed Locks (Redlock pattern), Sliding Window Rate Limiting.
* **Hands-on Experiment:** Build a cache-aside endpoint, simulate key expiration under load, and implement a mutex lock to prevent cache stampedes.

---

## Phase 3: Asynchronous Queues & Event Streaming (BullMQ, RabbitMQ, Kafka)

### Module 8: Background Job Processing with BullMQ (Redis-backed)
* **Concepts:** Decoupling heavy operations from the HTTP lifecycle; Returning `202 Accepted` in 2ms.
* **Production Features:** Delayed jobs, repeatable/cron jobs, exponential backoff retries, Dead Letter Queues (DLQ).
* **Hands-on Experiment:** Order checkout endpoint that completes payment in 5ms, pushes an invoice task to BullMQ, and processes PDF generation in a background worker.

### Module 9: Message Queuing with RabbitMQ
* **Concepts:** AMQP protocol; Producers, Exchanges (Direct, Fanout, Topic, Headers), Queues, Consumers.
* **Reliability:** Message Acknowledgments (`ack`/`nack`), prefetch count (backpressure control), dead-letter exchanges.
* **Hands-on Experiment:** RabbitMQ container with a Node.js Publisher and 3 competing workers, testing message durability and worker crash recovery.

### Module 10: High-Throughput Event Streaming with Apache Kafka
* **RabbitMQ vs. Kafka:** Deciding between a smart broker / dumb consumer (RabbitMQ) vs. a dumb broker / smart consumer distributed log (Kafka).
* **Concepts:** Topics, Partitions, Consumer Groups, Offsets, Log Retention, Partition Keys.
* **High Scale:** Why Kafka handles 100k+ events/sec via sequential disk writes and Linux OS zero-copy page cache.
* **Hands-on Experiment:** High-frequency event tracking producer and multi-partition consumer group with automatic rebalancing.

---

## Phase 4: High-Level System Design (HLD) & Real-World Architectures

### Module 11: System Design Fundamentals for 12–15 LPA Interviews
* **Building Blocks:** Load Balancers (Layer 4 vs. Layer 7, Round Robin, Consistent Hashing), Reverse Proxies (Nginx), API Gateways.
* **Scaling Data:** Read Replicas, Database Sharding strategies, CAP Theorem tradeoffs in practical engineering.
* **Resilience:** Circuit Breakers, Rate Limiting (Token Bucket / Leaky Bucket), Graceful Degradation.

### Module 12: Real-World Case Studies

#### 1. WhatsApp / Real-Time Chat Architecture
* **Core Design:** Persistent WebSockets vs. HTTP polling; TCP connection managers; Distributed Pub/Sub for message routing.
* **Deep Dives:** Offline message storage; Message delivery acknowledgments (sent, delivered, read receipt flow); Group chat fan-out.

#### 2. Uber / Ola Ride Hailing Architecture
* **Core Design:** Geospatial indexing (Google S2, Uber H3 Hexagonal Spatial Index).
* **Deep Dives:** Ingesting GPS pings from 100,000 drivers every 4 seconds; $O(1)$ nearest-driver matching engine; Dynamic surge pricing calculation.

#### 3. Zomato / Swiggy Food Delivery Architecture
* **Core Design:** Order State Machine (Created ➡️ Restaurant Confirmed ➡️ Food Prepared ➡️ Out for Delivery ➡️ Completed).
* **Deep Dives:** Distributed transactions using the **Saga Pattern** across Payment, Restaurant, and Delivery; Driver batching algorithms.

#### 4. Amazon / Flipkart Flash Sale (High-Concurrency Inventory)
* **Core Design:** Managing 50,000 requests/sec for limited stock (e.g., 500 units) without database locks or overselling.
* **Deep Dives:** Redis atomic counters with Lua scripts; Virtual waiting rooms and queue-based checkout throttling.

#### 5. Netflix / YouTube Video Streaming Architecture
* **Core Design:** Video ingestion, chunking, and encoding pipeline; Adaptive Bitrate Streaming (HLS / DASH).
* **Deep Dives:** CDN edge caching strategies (serving 95% of video bytes from local ISP caches); Chaos Engineering and Circuit Breaker patterns for microservice resilience.

---

## Phase 5: The 12–15 LPA Interview Playbook

* **The 45-Minute System Design Framework:**
  1. Functional & Non-Functional Requirements (5 mins)
  2. Back-of-the-envelope calculations: QPS, Storage, Bandwidth (5 mins)
  3. High-Level Diagram: Clients, LB, Gateway, Services, DBs (10 mins)
  4. Deep Dives into Core Bottlenecks: Caching, Queues, Concurrency (15 mins)
  5. Failure Scenarios & Tradeoffs: What happens when Redis dies? What if DB replica lags? (10 mins)
* **Machine Coding Round:** Structuring clean, testable, modular backend code in 60 minutes.
* **Resume & Storytelling:** How to frame your 1 YoE experience around latency, cost-efficiency, and throughput so interviewers evaluate you as a high-potential mid-level engineer.
