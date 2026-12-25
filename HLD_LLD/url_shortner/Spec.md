# URL Shortner - SPEC

## 1 Functional Requirements
- `Post /shorten` -> `{longurl, customAlias, expireInSeconds}` returns `{shortCode, shortUrl}`
- `GET /:code` -> Redirects to `longUrl` and increments clicks (`404` if missing, `410` if expired)
- `GET /stats/:code` -> Returns `{ longUrl, clicks, createdAt, expiresAt }`

## 2. Non-Functional Requirements
- Read-heavy (100:1 reads vs writes)
- Fast redirects (`< 10ms` using Redis Cache-Aside)
- Base62 unique short codes (`0-9`, `a-z`, `A-Z`)
- Reject invalid URLs (`400 Bad Request`)

## 3. Resource Estimation
- New URLs/day: 1,000,000 (1M writes/day)
- Read : Write ratio: 100 : 1
- Size per URL row: ~500 bytes (id, shortCode, longUrl, clicks, createdAt, expiresAt)
- Retention: 5 years (~2,000 days)

### 1. Traffic (QPS — Queries Per Second)
`Write QPS: 1,000,000 / (100,000 seconds in day approx.) = 10 writes/sec (Peak ~30/sec)
    Read QPS: 10 × 100 = 1,000 reads/sec (Peak ~3,000/sec)`

### 2. Database Storage (5 Years)
`Total Rows Per Day = 1,000,00 * 5 years (2000 days) = 2 billion rows
    Total rows: 1,000,000/day × 2,000 days = 2 Billion rows
    2,000,000,000 rows × 500 bytes = 1 TB (Terabyte)`

### 3. Redis Cache RAM (80/20 Rule)
`Cache the hot 20% of daily URLs: 200,000 URLs × 500 bytes = ~100 MB (even a tiny 1 GB Redis instance holds millions of hot links!)`

### 4. Bandwidth (Read traffic)
`1,000 reads/sec × 500 bytes = 500 KB/sec (~4 Mbps — super lightweight!)`

## 4. HLD
`CACHE ASIDE, CACHE STAMPADE`

## 5. LLD
 `REPOSITORY DESIGN PATTERN, DECORATOR DESIGN PATTERN`