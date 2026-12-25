# Flash Sale / E-Commerce Checkout — SPEC

> **Scope:** Backend-only interview practice project focusing on **inventory locking** (`FOR UPDATE` vs. Optimistic Versioning), **idempotency**, and **async order processing**. Single-item flash-sale checkout (no frontend, no multi-item cart, mocked payment gateway).

---

## 1. Functional Requirements (What the System Does)

| ID | Feature | Description |
| :--- | :--- | :--- |
| **F1** | View Item & Live Stock | Return current flash-sale product details, sale status (upcoming / active / ended), and remaining available stock. |
| **F2** | Reserve & Queue Order ("Buy Now") | Validate sale status, stock, and per-user limit. Atomically reserve requested quantity and return a `PENDING` order ticket immediately (not `CONFIRMED`). |
| **F3** | Per-User Quantity Limit | Enforce a maximum number of units per user per flash sale (e.g., max `K = 2` units). |
| **F4** | Simulated Payment & Hold Expiry | Process payment asynchronously after reservation. If payment succeeds → `CONFIRMED`. If payment fails or the hold window (TTL, e.g., 5 min) expires → `FAILED` / `EXPIRED` and release reserved stock back to available inventory. |
| **F5** | Check Order Status | Allow users to poll their order ticket and see its current state. |
| **F6** | Idempotency | Duplicate "Buy Now" requests or duplicate payment callbacks carrying the same idempotency key return the original result without double-deducting stock or double-charging. |

### Order State Lifecycle

```text
                       ┌── payment succeeds ──► CONFIRMED
                       │
[Buy Now] ──► PENDING ─┼── payment fails    ──► FAILED   ──► (release stock)
                       │
                       └── hold TTL expires ──► EXPIRED  ──► (release stock)
```

---

## 2. Non-Functional Requirements (How Well It Must Work)

| ID | Requirement | Target / Rule |
| :--- | :--- | :--- |
| **N1** | **Consistency (Zero Overselling)** | **Strong consistency (CP)** on inventory updates. Never sell more units than initial stock, even under heavy concurrent requests. |
| **N2** | **Latency** | `Buy Now` → `PENDING`: **p99 < 500ms** (target p95 < 200ms). Async payment → `CONFIRMED`: **< 5s** eventually. |
| **N3** | **Atomicity (No Ghost Stock)** | Stock deduction and `PENDING` ticket creation must be all-or-nothing. If a server crashes before a ticket is safely accepted, the reserved stock must **roll back** (never stuck unavailable). |
| **N4** | **Burst Handling & Fast-Fail** | Gracefully absorb hot-SKU traffic spikes (e.g., **10,000 req/sec** on 1 item) using rate limiting and fast-fail rejection once sold out. |
| **N5** | **Idempotency & Safety** | Safe retries on both order creation and payment confirmation. |
