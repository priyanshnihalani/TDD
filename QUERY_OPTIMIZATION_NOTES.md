# PostgreSQL Query Optimization — Detailed Notes

---

## 1. Practice Setup (Seed Script)

Schema used for all experiments (`10,000` users, `1,000` products, `100,000` orders):

```sql
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    country TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE products (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price NUMERIC(10, 2) NOT NULL
);

CREATE TABLE orders (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id),
    product_id INT NOT NULL REFERENCES products(id),
    amount NUMERIC(10, 2) NOT NULL,
    status TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

INSERT INTO users (name, country)
SELECT 'User_' || g, (ARRAY['US', 'IN', 'UK', 'DE', 'CA'])[1 + (g % 5)]
FROM generate_series(1, 10000) AS g;

INSERT INTO products (name, category, price)
SELECT 'Product_' || g,
       (ARRAY['Electronics', 'Books', 'Clothing', 'Home'])[1 + (g % 4)],
       (random() * 500 + 10)::NUMERIC(10, 2)
FROM generate_series(1, 1000) AS g;

INSERT INTO orders (user_id, product_id, amount, status)
SELECT 1 + (random() * 9999)::INT,
       1 + (random() * 999)::INT,
       (random() * 1000 + 5)::NUMERIC(10, 2),
       (ARRAY['completed', 'pending', 'cancelled'])[1 + (g % 3)]
FROM generate_series(1, 100000) AS g;

CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_product_id ON orders(product_id);
CREATE INDEX idx_orders_status ON orders(status);

ANALYZE users;
ANALYZE products;
ANALYZE orders;
```

---

## 2. `EXPLAIN`, `ANALYZE`, and `BUFFERS`

| Command | What it does | Runs the query? |
| :--- | :--- | :--- |
| `EXPLAIN` | Shows the **planned** execution tree and **estimated** cost/rows. | **No** |
| `EXPLAIN ANALYZE` | Runs the query and adds **actual** time (ms), actual rows, and `loops`. | **Yes** |
| `EXPLAIN (ANALYZE, BUFFERS)` | Also shows 8 KB page reads/hits in RAM vs. Disk. | **Yes** |

### Anatomy of a Plan Line
```text
Sort  (cost=18349.82..18599.82 rows=100000 width=35) (actual time=141.615..169.910 rows=100000.00 loops=1)
```

1. **First parentheses — The Estimate (Planner's Guess):**
   - `cost=18349.82..18599.82`: Internal work units (not ms). First number = startup cost to return row #1; second number = total cost to return all rows.
   - `rows=100000`: Estimated output rows.
   - `width=35`: Estimated average row size in **bytes**.
2. **Second parentheses — The Reality (Actual Execution):**
   - `actual time=141.615..169.910`: Real clock time in **milliseconds** (`141.6 ms` to first row, `169.9 ms` to finish all rows).
   - `rows=100000.00`: Actual rows produced (averaged per loop if `loops > 1`).
   - `loops=1`: How many times this node executed.
     - **Important:** If `loops=2000`, total time for that node ≈ `actual time × loops`.
3. **Reading Order:** Read **bottom-up / inside-out**. Each `->` child node feeds its rows up into its parent node.

### Understanding `BUFFERS`
Postgres stores data in **8 KB pages (blocks)**:
- `shared hit=N`: Found `N` pages already in fast RAM (`shared_buffers`).
- `read=N`: Had to fetch `N` pages from slower disk/OS cache.
- `dirtied=N`: Modified `N` pages in RAM.
- `temp read=N written=N`: Spilled temporary sort/hash data to disk because `work_mem` was full.

### Common Scan & Join Nodes Seen in Plans
- **`Seq Scan`:** Reads the entire table from start to finish (fast for small tables or when returning >10–15% of rows).
- **`Bitmap Index Scan` + `Bitmap Heap Scan`:** Index scan builds a map of matching page locations, then Heap Scan fetches those pages in order.
- **`Index Only Scan`:** Answers the query directly from the index without touching the table heap (requires `VACUUM` to keep the visibility map updated; otherwise `Heap Fetches > 0`).
- **`Hash Join`:** Loads the smaller side into an in-memory hash table (`Hash`) and probes it with the larger side (`loops=1`).
- **`Nested Loop`:** For each outer row, probes the inner table (`loops=N`). Great when outer rows are few and inner has an index; terrible when outer rows are misestimated as small (`50` vs `2000`).
- **`HashAggregate`:** Deduplicates (`DISTINCT`) or aggregates (`GROUP BY`) using an in-memory hash table.

### Cold Cache vs. Warm Cache Testing
Postgres has **no SQL command** to clear `shared_buffers` (`DISCARD ALL` only resets session state, not RAM cache). To test cold-cache performance on Windows:
```powershell
Restart-Service postgresql*
# or for Docker:
docker restart <container_name>
```

---

## 3. `JOIN` vs. `Subquery`

### Types of Subqueries
1. **Non-Correlated Subquery (Independent):**
   - Does not reference the outer query; runs **once** (`loops=1`).
   ```sql
   SELECT * FROM orders
   WHERE amount > (SELECT AVG(amount) FROM orders);
   ```
2. **Correlated Subquery (Dependent):**
   - References a column from the outer query (e.g., `u.id`). Cannot run independently; often executes **once per outer row** (`loops=N`).
   ```sql
   SELECT u.id,
       (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS order_count
   FROM users u;
   ```
3. **By Return Shape:**
   - **Scalar:** Returns 1 value (e.g., `COUNT(*)`, `AVG(amount)`).
   - **Multi-row:** Returns a list of rows (used with `IN`, `EXISTS`, `NOT EXISTS`).
   - **Derived Table:** Subquery in `FROM` (e.g., `SELECT * FROM (...) AS sub`).

### Real Benchmark Comparison (`optimization` DB)

**Goal:** Find all users who have at least one `'completed'` order (`9,648` unique users out of `10,000`).

| Approach | Execution Time | `HashAggregate` Memory | Why |
| :--- | :--- | :--- | :--- |
| `JOIN` + `DISTINCT` | `27.218 ms` | `793 kB` | Joined all `33,333` completed orders to `users` first, then deduplicated `(u.id, u.name)`. |
| `EXISTS` (Subquery) | `20.892 ms` | `537 kB` | Deduplicated `o.user_id` down to `9,648` IDs **first**, then joined with `users`. |

### Converting Between Subquery and `JOIN`

1. **Correlated Subquery in `SELECT` ↔ `LEFT JOIN` + `GROUP BY`**
   ```sql
   -- Subquery (slow: loops=2000)
   SELECT u.id, u.name,
       (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id AND o.status = 'completed') AS completed_orders
   FROM users u;

   -- Converted to LEFT JOIN + GROUP BY:
   -- 1. Move inner table to LEFT JOIN
   -- 2. Move WHERE conditions into ON
   -- 3. Use COUNT(o.id) (not COUNT(*), so NULLs count as 0) & add GROUP BY
   SELECT u.id, u.name, COUNT(o.id) AS completed_orders
   FROM users u
   LEFT JOIN orders o
       ON o.user_id = u.id
       AND o.status = 'completed'
   GROUP BY u.id, u.name;
   ```
   > **SQL `GROUP BY` Rule:** Whenever `SELECT` contains an aggregate function (`COUNT`, `SUM`, `AVG`, `MIN`, `MAX`), **every non-aggregated column in `SELECT`** (`u.id`, `u.name`) must appear in `GROUP BY` so SQL knows how to group rows.

2. **`EXISTS` / `IN` (in `WHERE`) ↔ `JOIN` + `DISTINCT`**
   ```sql
   SELECT u.id, u.name FROM users u
   WHERE EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id);
   -- vs:
   SELECT DISTINCT u.id, u.name FROM users u
   JOIN orders o ON o.user_id = u.id;
   ```

3. **`NOT EXISTS` (in `WHERE`) ↔ `LEFT JOIN ... WHERE o.id IS NULL`**
   ```sql
   SELECT u.id, u.name FROM users u
   WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id);
   -- vs:
   SELECT u.id, u.name FROM users u
   LEFT JOIN orders o ON o.user_id = u.id
   WHERE o.id IS NULL;
   ```
   > **Avoid `NOT IN`:** If the subquery returns even a single `NULL`, `NOT IN` evaluates to `UNKNOWN` and returns **0 rows**.

### Decision Cheat Sheet: What to Use When
- **Use `JOIN`** when you need **columns from both tables**, or when **counting/summing** per parent row (`LEFT JOIN` + `GROUP BY`).
- **Use `EXISTS`** when you only need a **Yes/No existence check** (*"users with at least 1 order"*).
- **Use `NOT EXISTS`** (or `LEFT JOIN ... IS NULL`) when checking for **0 matches**.
- **Avoid** correlated subqueries inside `SELECT` on large outer result sets (`loops=N`).

---

## 4. Self-Join & Cross-Join

- **Self-Join:** Joining a table to **itself** using two aliases to compare rows within the same table (e.g., org charts or finding pairs).
  ```sql
  SELECT e.name AS employee, m.name AS manager
  FROM employees e
  JOIN employees m ON e.manager_id = m.id;
  ```
- **Cross-Join:** Cartesian product—pairs **every row** from Table A with **every row** from Table B (`N × M` rows).
  ```sql
  SELECT s.size, c.color
  FROM sizes s
  CROSS JOIN colors c;
  ```
  > Never accidentally `CROSS JOIN` large tables (`10,000 × 10,000 = 100,000,000` rows).

---

## 5. `work_mem` & Disk Spills

`work_mem` controls how much RAM a single sort or hash operation can use before spilling to disk.

| Setting | Sort Method | Temp Disk I/O | Execution Time (`ORDER BY amount DESC` on 100k rows) |
| :--- | :--- | :--- | :--- |
| `SET work_mem = '64kB';` | `external merge  Disk: 4936kB` | `temp read=1843 written=1979` | `174.577 ms` |
| `SET work_mem = '64MB';` | `quicksort  Memory: 8541kB` | `0` | `64.446 ms` (~2.7x faster) |

> Remember: `work_mem` is **per operation** (a complex query with 4 sorts/hashes can use `4 × work_mem`), so don't set it too high globally. Reset session overrides with `RESET work_mem;`.

---

## 6. Table Bloat, `VACUUM`, & HOT Updates

In PostgreSQL (MVCC), `UPDATE` and `DELETE` do **not** overwrite rows in place:
- `DELETE` marks the old row as **dead**.
- `UPDATE` marks the old row as **dead** and writes a **new row version**.
- **Bloat:** Accumulated dead rows waste space and slow down scans.
- **`VACUUM`:** Reclaims space from dead rows so it can be reused (and updates the visibility map for `Index Only Scan`).
  - *Note:* `VACUUM` **cannot** run inside a transaction block (`SQL state: 25001`)—run it as a standalone statement.

### Monitoring via `pg_stat_user_tables`
```sql
SELECT relname, n_live_tup, n_dead_tup, n_tup_hot_upd
FROM pg_stat_user_tables
WHERE relname = 'orders';
```
- `n_live_tup`: Active rows.
- `n_dead_tup`: Dead rows waiting for `VACUUM`.
- `n_tup_hot_upd`: **HOT (Heap-Only Tuple)** updates.

### How HOT Updates Work
- **Normal Update:** Moves row to a new version and updates **every index** on the table.
- **HOT Update (Fast Shortcut):** If:
  1. The updated row fits on the **exact same 8 KB page**, **AND**
  2. **No indexed column** was modified,
  then Postgres leaves all indexes untouched and places a tiny pointer on the same page.
- **Why `n_tup_hot_upd` can be `0`:** Freshly `INSERT`ed pages are 100% full (`fillfactor = 100`), leaving no room on the same page. Update-heavy tables often use `fillfactor = 80` to leave 20% free space per page for HOT updates.

---

## 7. Planner Statistics & Index Tuning Case Study

During our challenge query (`LOWER(u.country) = 'us'` + `status = 'completed'`):
1. **Baseline (No functional index, correlated subqueries):**
   - `Seq Scan on users` + `SubPlan 2` (`loops=2000`) → `28,267` buffers, `44.4 ms`.
2. **Adding Functional Index (`idx_users_lower_country` on `LOWER(country)`):**
   - Fixed `Seq Scan` on `users`, but Postgres estimated `rows=50` instead of `2000` because `ANALYZE users;` hadn't run after creating the expression index.
   - `SubPlan 2` still had `loops=2000` → `28,267` buffers.
3. **Adding Partial Index (`idx_orders_completed_user` on `orders(user_id) WHERE status = 'completed'`):**
   - Cut `Buffers` from `28,267` → **`10,819`** and `Execution Time` down to **`26.6 ms`**, enabling `Index Only Scan` on `SubPlan 1`.
4. **Running `ANALYZE users;`:**
   - Fixed the planner estimate from `rows=50` → **`rows=2000`** (matching `actual rows=2000.00`).
5. **Rewriting `SubPlan`s to `LEFT JOIN` + `GROUP BY`:**
   - Eliminates correlated `SubPlan`s so `orders` can be joined in a single pass instead of repeated per-row subplans.

---

## 8. Quick Production & Interview Checklist
1. Always inspect slow queries with **`EXPLAIN (ANALYZE, BUFFERS)`**—never guess.
2. Check **`rows` vs `actual rows`**: if they differ by 10x+, run `ANALYZE <table>;` (or `CREATE STATISTICS` for correlated columns).
3. Watch for **`loops=N`** (correlated subqueries / bad Nested Loops) → rewrite as `LEFT JOIN` + `GROUP BY` or `Hash Join`.
4. Watch for **`temp read/written`** or **`external merge Disk`** → tune `work_mem` or add an index that provides pre-sorted order.
5. Use **`EXISTS`** for existence checks, **`NOT EXISTS`** (never `NOT IN`) for non-existence.
6. Don't over-index write-heavy tables—extra indexes slow down `INSERT`/`UPDATE`/`DELETE` and block **HOT updates**.
