# Ticket Booking System (BookMyShow) — HLD, LLD & DB Practice

A backend-only TypeScript + PostgreSQL (Prisma) + Redis project built to practice **Database Design**, **Low-Level Design (LLD)**, **High-Level Design (HLD)**, and **Query Optimization**.

---

## 1. Database Design Concepts Learned

- **Normalization & Explicit Junction Tables:**
  - `Seat` stores physical seat templates (`A1`, `price`), reused across multiple `Show`s.
  - `Showseat` is an explicit junction table (`Show` ↔ `Seat`) holding per-show seat state (`AVAILABLE | LOCKED | BOOKED`), because availability depends on *both* the show and the seat.
  - `BookingSeat` (`Bookings` ↔ `Showseat`) allows one `Bookings` checkout to hold multiple seats without duplicating user/payment metadata.
- **Composite Unique Constraints (`@@unique`):**
  - `@@unique([showId, seatId])` on `Showseat` prevents duplicate seat entries per show and creates a composite index.
  - `@@unique([bookingId, showseatId])` on `BookingSeat` prevents adding the same seat twice to one booking.
- **Single-Column Uniqueness for Idempotency:**
  - `idempotancy String @unique` on `Payment` prevents duplicate payment processing on retries/webhooks.
- **Modeling Money & History:**
  - Store `price` / `amount` as `Int` (smallest currency unit), never floats.
  - Keep `Payment` as a separate `1:N` table from `Bookings` so failed payment attempts and retries are preserved.

---

## 2. Low-Level Design (LLD) Concepts

- **Constructor Dependency Injection:**
  - `TicketBooking(prisma)` receives its database client via constructor rather than hardcoding globals, making testing and swapping dependencies clean.
- **Booking State Machine (Planned):**
  - Explicit allowed transitions (`NOTSTARTED` → `PENDING` → `CONFIRMED | CANCELLED`) with terminal state guards (`InvalidStateTransitionError`) so late payments cannot revive a cancelled booking.
- **Deadlock Avoidance via Deterministic Lock Ordering (Planned):**
  - Sorting `seatIds` ascending before locking (`FOR UPDATE NOWAIT`) prevents circular deadlocks when concurrent users request `[1, 2]` and `[2, 1]`.
- **Typed Domain Errors:**
  - Mapping Postgres lock errors (`55P03`) and illegal state transitions into clear domain errors (`SeatUnavailableError`, `InvalidStateTransitionError`).

---

## 3. High-Level Design (HLD) Concepts

- **Pessimistic Row-Level Locking (`FOR UPDATE NOWAIT`):**
  - Locks target `Showseat` rows inside a short transaction and fails fast (`55P03`) under contention instead of blocking connections and exhausting the DB pool.
- **Two-Tier Locking: Redis TTL Holds + Postgres Source of Truth (Planned):**
  - **Redis (`SET NX EX` / Lua script):** Absorbs high-concurrency temporary seat holds with automatic TTL expiration.
  - **Postgres:** Authoritative durable state for confirmed bookings.
- **Idempotent Payment Handling & Failure Simulation (Planned):**
  - `PaymentSimulator` supporting `SUCCEED`, `FAIL`, `DELAY`, and `DUPLICATE_CALLBACK` to test idempotency keys and stale-hold reconciliation.
- **Query Optimization (Planned):**
  - Benchmarking `EXPLAIN (ANALYZE, BUFFERS)` on seeded data, composite/partial indexes, and avoiding N+1 queries.

---

## 4. Testing Strategy (`node:test` + `tsx`)

1. **Unit Tests (Pure Logic):** State machine transitions & edge cases.
2. **Integration & Concurrency Tests (Real Postgres/Redis):**
   - `getAllSeats(showId)` against seeded data.
   - `Promise.all` race-condition tests proving only 1 of N concurrent users wins a seat.
   - Transaction rollback verification when one seat in a multi-seat request is unavailable.

---

## Progress Tracker

- [x] PostgreSQL + Prisma 7 setup & migrations
- [x] 6-table relational schema (`User`, `Seat`, `Show`, `Showseat`, `Bookings`, `BookingSeat`, `Payment`)
- [x] Idempotent seed script (`prisma/seeds.ts`)
- [x] `TicketBooking.getAllSeats(showId)` + `node:test` integration tests
- [ ] Booking State Machine (`NOTSTARTED` → `PENDING` → `CONFIRMED | CANCELLED`)
- [ ] `bookSeatsForShow` with `FOR UPDATE NOWAIT` + `Promise.all` concurrency test
- [ ] `payForShow` + `PaymentSimulator` + `idempotancyKey`
- [ ] Redis TTL seat holds (Lua script) + `EXPLAIN ANALYZE` query tuning