# SQL Study Notes: Window Functions & Subqueries

> Reference table used in examples: `public."GameScores"` (`Player`, `Team`, `Day`, `Points`)

---

# Part 1: SQL Window Functions

## 1. Core Concept
* **`GROUP BY`** collapses multiple rows into **one summary row per group** (you lose individual row details).
* **Window Functions** perform calculations across a set of related rows (a "window") **without collapsing rows**—every original row stays in the output, with a new calculated column attached.

## 2. Where Window Functions Run in SQL Execution Order
Understanding execution order explains almost every window-function error:

1. `FROM` / `JOIN`
2. `WHERE` *(filters rows **before** windows are built)*
3. `GROUP BY`
4. `HAVING`
5. **Window Functions (`OVER ...`)**
6. `SELECT`
7. `DISTINCT`
8. `ORDER BY`
9. `LIMIT`

> **Key takeaway:** Because Window Functions run **after `WHERE`**, you **cannot** filter on a window function inside `WHERE` (e.g., `WHERE RANK() OVER (...) = 1` fails). You must wrap the query in a **subquery** or **CTE (`WITH`)** and filter in the outer query (or use `QUALIFY` in Snowflake/BigQuery/DuckDB).

---

## 3. Syntax Anatomy
```sql
function_name(expression) OVER (
  [PARTITION BY col1, ...]
  [ORDER BY col2 [ASC|DESC], ...]
  [frame_clause]
)
```

| Clause | Required? | What it does |
| :--- | :--- | :--- |
| **`OVER (...)`** | Yes | Tells SQL this is a window function, not a regular `GROUP BY` aggregate. |
| **`PARTITION BY`** | Optional | Splits rows into independent buckets (like `GROUP BY`, but without squishing). If omitted, the entire result set is one single window. |
| **`ORDER BY`** | Optional* | Sorts rows **inside each partition**. *Required* for ranking and `LAG`/`LEAD`. Changes aggregates (`SUM`, `AVG`, `COUNT`) into **running** calculations. |
| **`frame_clause`** | Optional | Restricts which rows around the current row are included (e.g., `ROWS BETWEEN 6 PRECEDING AND CURRENT ROW`). |

---

## 4. The 3 Categories of Window Functions

### A. Ranking Functions
Always require `ORDER BY` inside `OVER (...)`. Difference shows up on **ties** (e.g. scores `80, 70, 70, 50` ordered `DESC`):

| Function | Output on `80, 70, 70, 50` | Behavior |
| :--- | :--- | :--- |
| **`ROW_NUMBER()`** | `1, 2, 3, 4` | Unique sequential number; breaks ties arbitrarily (add a tie-breaker to `ORDER BY` for determinism). |
| **`RANK()`** | `1, 2, 2, 4` | Ties get the same rank; **skips** the next number(s). |
| **`DENSE_RANK()`** | `1, 2, 2, 3` | Ties get the same rank; **never skips** numbers. |
| **`NTILE(n)`** | `1, 1, 2, 2` *(for `n=2`)* | Splits rows into `n` roughly equal buckets. |

```sql
SELECT
  "Player", "Team", "Points",
  RANK() OVER (PARTITION BY "Team" ORDER BY "Points" DESC) AS team_rank
FROM public."GameScores";
```

### B. Aggregate Window Functions (`SUM`, `AVG`, `COUNT`, `MIN`, `MAX`)
* **Without `ORDER BY`** -> Sees the **entire partition** (gives the group total/average on every row):
  ```sql
  SUM("Points") OVER (PARTITION BY "Team") AS team_total
  ```
* **With `ORDER BY`** -> Sees from the **start of the partition up to the current row** (gives a **running total**):
  ```sql
  SUM("Points") OVER (PARTITION BY "Player" ORDER BY "Day") AS running_total
  ```

### C. Value / Offset Functions
Always require `ORDER BY` inside `OVER (...)`:

* **`LAG(col, offset, default)`**: Looks **backward** `offset` rows (default `1`, returns `default` or `NULL` if none).
* **`LEAD(col, offset, default)`**: Looks **forward** `offset` rows.
  ```sql
  SELECT
    "Player", "Day", "Points",
    "Points" - LAG("Points", 1, 0) OVER (PARTITION BY "Player" ORDER BY "Day") AS diff_from_yesterday
  FROM public."GameScores";
  ```
* **`FIRST_VALUE(col)` / `LAST_VALUE(col)` / `NTH_VALUE(col, n)`**: Returns the first, last, or `n`-th value in the window frame.
  > **Interview Gotcha:** `LAST_VALUE()` with `ORDER BY` only looks up to the `CURRENT ROW` by default, so it just returns the current row! To get the true last value of the partition, add:
  > `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`.

### D. Statistical / Distribution Functions
* **`PERCENT_RANK()`**: Relative rank from `0` to `1`: `(rank - 1) / (total_rows - 1)`.
* **`CUME_DIST()`**: Cumulative distribution (fraction of rows `<=` current row, from `> 0` to `1`).
* **Share of Total (No special function needed):**
  ```sql
  SELECT
    "Player", "Team", "Points",
    ROUND("Points" * 100.0 / SUM("Points") OVER (PARTITION BY "Team"), 2) AS pct_of_team
  FROM public."GameScores";
  ```

---

## 5. Window Frame Clauses (`ROWS` vs. `RANGE` vs. `GROUPS`)
Syntax:
```sql
AVG("Points") OVER (
  PARTITION BY "Player"
  ORDER BY "Day"
  ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
)
```
Common frame boundaries:
* `UNBOUNDED PRECEDING` — First row of the partition
* `N PRECEDING` — `N` rows before current row
* `CURRENT ROW` — The current row
* `N FOLLOWING` — `N` rows after current row
* `UNBOUNDED FOLLOWING` — Last row of the partition

### `ROWS` vs. `RANGE` (Classic Mid/Senior Interview Question)
Suppose a player has **two** games on Day 1 (`50` and `30`) and one on Day 2 (`80`):

| Mode | What it groups | Running `SUM` on Day 1 rows |
| :--- | :--- | :--- |
| **`ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`** | Counts **physical rows** one by one. | Row 1 = `50`, Row 2 = `80` |
| **`RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`** *(Default when `ORDER BY` is present!)* | Groups **logical ties** (same `ORDER BY` value) together. | Row 1 = **`80`**, Row 2 = **`80`** |
| **`GROUPS BETWEEN 1 PRECEDING AND CURRENT ROW`** | Counts **distinct peer groups** (not individual rows). | Includes all rows from previous `Day` value + current `Day` value. |

> **Rule of thumb:** Always specify **`ROWS BETWEEN ...`** explicitly when building moving averages or row-by-row running totals so ties don't surprise you.

---

## 6. Pro Features & Edge Cases

### A. `NULL` Ordering (`NULLS FIRST` / `NULLS LAST`)
In PostgreSQL, `ORDER BY col DESC` puts **`NULL`s FIRST** by default! If you rank scores descending and one player has `NULL` points, they get **Rank 1** unless you write:
```sql
RANK() OVER (PARTITION BY "Team" ORDER BY "Points" DESC NULLS LAST)
```

### B. Named `WINDOW` Clause (Clean DRY SQL)
If you reuse the same `OVER (...)` multiple times, define it once at the bottom (after `HAVING`, before `ORDER BY`):
```sql
SELECT
  "Player", "Day", "Points",
  SUM("Points") OVER w AS running_total,
  AVG("Points") OVER w AS running_avg
FROM public."GameScores"
WINDOW w AS (PARTITION BY "Player" ORDER BY "Day" ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW);
```

### C. Gaps & Islands (Consecutive Streaks Pattern)
To find consecutive days a player played (e.g., streaks), subtract `ROW_NUMBER()` from `Day`:
```sql
WITH grouped AS (
  SELECT
    "Player",
    "Day",
    "Day" - ROW_NUMBER() OVER (PARTITION BY "Player" ORDER BY "Day") AS island_id
  FROM public."GameScores"
)
SELECT "Player", MIN("Day") AS streak_start, MAX("Day") AS streak_end, COUNT(*) AS streak_len
FROM grouped
GROUP BY "Player", island_id;
```
**Why it works:** When `"Day"` increases by 1 (`1, 2, 3`) and `ROW_NUMBER()` increases by 1 (`1, 2, 3`), `Day - rn` stays **constant** (`0, 0, 0`). Any gap in days changes the constant and starts a new island!

### D. Performance & Indexing
* Window functions usually require a **Sort** step for each unique `(PARTITION BY, ORDER BY)` combination.
* A **composite B-tree index** on `(partition_col, order_col)` lets PostgreSQL/MySQL read rows already sorted and avoid an expensive in-memory/disk sort.
* Putting multiple functions with the **exact same** `OVER (PARTITION BY ... ORDER BY ...)` lets the engine do **one** sort instead of several.

---

## 6. When to Use vs. When NOT to Use (Window Functions)

| Use Window Functions when... | Do NOT use Window Functions when... |
| :--- | :--- |
| You need **both** row-level details and group stats (e.g., player score + team average). | You **only** need the summary per group -> use `GROUP BY` (simpler & faster). |
| You need Top-N per group or deduplication (`ROW_NUMBER()`, `DENSE_RANK()`). | You want a simple filter on raw columns -> use `WHERE`. |
| You need running totals, moving averages, or row-to-row comparisons (`LAG`/`LEAD`). | You are on a massive table and don't need row-level output (window functions require sorting partitions). |

---
---

# Part 2: SQL Subqueries

## 1. Core Concept
A **subquery** is a `SELECT` query nested inside parentheses `( ... )` within another query (`SELECT`, `FROM`, `WHERE`, or `HAVING`).

---

## 2. Types of Subqueries (By Location & Output)

### A. Scalar Subquery (Returns 1 row, 1 column)
Used anywhere a single value is expected (`=`, `>`, `<`, or in `SELECT`):
```sql
-- Players who scored above the overall average
SELECT "Player", "Day", "Points"
FROM public."GameScores"
WHERE "Points" > (SELECT AVG("Points") FROM public."GameScores");
```
*(Errors out if the inner query returns more than 1 row!)*

### B. Multi-Row Subquery (Returns 1 column, many rows)
Used with `IN`, `NOT IN`, `ANY` / `SOME`, `ALL`:
```sql
-- All games of any player who ever scored 90+
SELECT "Player", "Day", "Points"
FROM public."GameScores"
WHERE "Player" IN (
  SELECT "Player" FROM public."GameScores" WHERE "Points" >= 90
);
```
* **`> ALL (subquery)`**: Must be greater than **every** value in the list (equivalent to `> MAX(...)`).
* **`> ANY (subquery)`**: Must be greater than **at least one** value in the list (equivalent to `> MIN(...)`).

### C. Scalar Subquery in `SELECT` (Projection)
You can put a 1-row, 1-column subquery inside `SELECT` to attach a summary column, though a Window Function is usually cleaner:
```sql
SELECT
  "Player", "Points",
  "Points" - (SELECT AVG("Points") FROM public."GameScores") AS diff_from_class_avg
FROM public."GameScores";
```
*(Errors with `"more than one row returned by a subquery used as an expression"` if the inner query returns 2+ rows.)*

### D. Derived Table / Subquery in `FROM` (Returns a virtual table)
Used when you need to query the result of another query (e.g., filtering a window function, or taking an `AVG` of a `SUM`).
```sql
-- Top scorer per team
SELECT *
FROM (
  SELECT
    "Player", "Team", "Points",
    RANK() OVER (PARTITION BY "Team" ORDER BY "Points" DESC) AS rnk
  FROM public."GameScores"
) AS ranked
WHERE rnk = 1;
```
> **Rule:** Subqueries in `FROM` **must** have an alias (`AS ranked`) in PostgreSQL and MySQL.

### E. `LATERAL` Subqueries (PostgreSQL / MySQL 8+ / Snowflake)
Normally, a subquery in `FROM` **cannot** reference columns from a table listed before it in `FROM`. Adding **`LATERAL`** unlocks that—letting you run a "for-each-row" subquery that returns **multiple rows/columns** (unlike a scalar subquery):
```sql
-- Top 1 highest-scoring game for each team (alternative to ROW_NUMBER)
SELECT t."Team", top_game."Player", top_game."Points"
FROM (SELECT DISTINCT "Team" FROM public."GameScores") AS t
CROSS JOIN LATERAL (
  SELECT g."Player", g."Points"
  FROM public."GameScores" AS g
  WHERE g."Team" = t."Team"
  ORDER BY g."Points" DESC
  LIMIT 1
) AS top_game;
```
*(Super useful with `LIMIT N` per group when you have an index on `(team, points DESC)`!)*

---

## 3. Non-Correlated vs. Correlated Subqueries

| Feature | Non-Correlated Subquery | Correlated Subquery |
| :--- | :--- | :--- |
| **Dependency** | Independent—can be highlighted and run on its own. | References a column from the **outer** query. |
| **Execution** | Runs **once** before the outer query. | Conceptually runs **once per row** of the outer query (like a nested loop). |
| **Performance** | Usually fast. | Can be slow on large tables (often better rewritten as a `JOIN` or Window Function). |

**Correlated Subquery Example** (*"Games where a player beat their own average"*):
```sql
SELECT g1."Player", g1."Day", g1."Points"
FROM public."GameScores" AS g1
WHERE g1."Points" > (
  SELECT AVG(g2."Points")
  FROM public."GameScores" AS g2
  WHERE g2."Player" = g1."Player"
);
```
*(Note: You can also solve this cleanly with a Window Function: `AVG("Points") OVER (PARTITION BY "Player")` inside a CTE/derived table!)*

---

## 4. `EXISTS` and `NOT EXISTS`
`EXISTS` is a correlated subquery that only checks **whether at least 1 row matches** (returns `TRUE` or `FALSE`).
* SQL **short-circuits** (stops scanning as soon as it finds the first match).
* What you put in `SELECT` doesn't matter—`SELECT 1` is standard.
* **Always** include a `WHERE` linking the inner table to the outer table! Without it, `EXISTS` is always `TRUE` and `NOT EXISTS` is always `FALSE`.

```sql
SELECT DISTINCT g."Player"
FROM public."GameScores" AS g
WHERE NOT EXISTS (
  SELECT 1
  FROM (VALUES ('Sam', 90), ('Leo', 80), (NULL, NULL)) AS top_players(player, score)
  WHERE top_players.player = g."Player"
);
```

---

## 5. The Famous `NOT IN` + `NULL` Trap (Three-Valued Logic)
SQL booleans have **3** states: `TRUE`, `FALSE`, and `UNKNOWN` (caused by `NULL`).
* `WHERE x NOT IN ('Sam', NULL)` expands to: `x != 'Sam' AND x != NULL`.
* `x != NULL` is **always `UNKNOWN`**.
* `TRUE AND UNKNOWN` = **`UNKNOWN`**.
* `WHERE` only keeps `TRUE` rows -> **`NOT IN` returns 0 rows silently!**

**Rule:** Never use `NOT IN (subquery)` if the column can ever be `NULL`. Always use **`NOT EXISTS`** (or `LEFT JOIN ... WHERE right_table.col IS NULL`).

---

## 6. Rewriting Slow Correlated Subqueries (Optimization)
A correlated subquery can degrade toward $O(N^2)$ if the optimizer can't decorrelate it. Rewriting it as a **Window Function** or **`JOIN`** usually brings it down to $O(N \log N)$ or $O(N)$:

```sql
-- Correlated (runs inner avg per row conceptually):
SELECT g1."Player", g1."Points"
FROM public."GameScores" AS g1
WHERE g1."Points" > (
  SELECT AVG(g2."Points") FROM public."GameScores" AS g2 WHERE g2."Player" = g1."Player"
);

-- Rewritten with a Window Function (single scan + sort):
WITH with_avg AS (
  SELECT "Player", "Points", AVG("Points") OVER (PARTITION BY "Player") AS player_avg
  FROM public."GameScores"
)
SELECT "Player", "Points"
FROM with_avg
WHERE "Points" > player_avg;
```

---

## 7. Interview Decision Matrix: Which Tool to Pick?

| Goal | Best Tool | Why |
| :--- | :--- | :--- |
| **Top-N per group / Deduplication** | **CTE (`WITH`) + Window Function** (or `LATERAL` + `LIMIT N`) | Clean, readable, single pass with `ROW_NUMBER()` or `DENSE_RANK()`. |
| **Compare row to its own group's `AVG`/`MAX`/`SUM`** | **Window Function** (instead of correlated subquery) | Avoids nested-loop slowness; keeps code concise. |
| **Check if a match does / doesn't exist** | **`EXISTS` / `NOT EXISTS`** | Fast (semi-join / anti-join, short-circuits) and immune to the `NULL` trap. |
| **Need columns from two tables in output** | **`JOIN`** | Subqueries in `WHERE` can't return extra columns to `SELECT`. |
| **Multi-step query logic** | **CTE (`WITH ... AS`)** | Much easier to read and debug than deeply nested `FROM (SELECT ...)` subqueries. |
