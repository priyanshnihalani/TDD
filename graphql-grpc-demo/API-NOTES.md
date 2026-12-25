# API Architecture Notes — REST, GraphQL, RPC, gRPC & JSON

Simple, practical notes covering **REST vs. GraphQL**, **RPC vs. gRPC**, **Client-Server vs. Microservices**, and **JSON vs. Protobuf**.

---

## 1. REST vs. GraphQL

Think of them like two different restaurants:
- **REST = Set Menu:** Every dish has its own counter (`/users/1`, `/users/1/posts`). You get whatever comes in that combo.
- **GraphQL = Build-Your-Own Bowl:** One counter (`/graphql`). You send a **Query** listing the exact fields you want, and get only that shape in 1 trip.

### Key Terms
| Term | Simple Meaning |
| :--- | :--- |
| **Endpoint** | A specific URL (`/songs`, `/users/1`). REST has many; GraphQL has one (`/graphql`). |
| **Over-fetching** | Getting *more* fields than your screen actually needs (wasting bandwidth). |
| **Under-fetching** | One request doesn't return enough connected data, forcing extra follow-up trips. |
| **Query** (GraphQL) | Asking for data (like `GET` in REST). |
| **Mutation** (GraphQL) | Changing data—create/update/delete (like `POST`/`PUT`/`DELETE` in REST). |
| **Schema** (GraphQL) | The menu/rulebook listing all types and fields clients are allowed to ask for. |
| **Resolver** (GraphQL) | The backend function ("chef") that fetches the data for a field. |

### Why not just make custom REST endpoints per page?
- You *can* for small apps (`/home-data`).
- In large apps with Web, iOS, Android, and Smart TV, maintaining dozens of page-specific endpoints ("endpoint explosion") or custom `?fields=...&include=...` query parsers becomes messy—which is why GraphQL was created.

### Trade-offs: Why GraphQL can be complex
1. **More boilerplate:** Needs a schema, resolvers, and GraphQL server/client setup.
2. **N+1 Query Problem:** Fetching 50 songs + each song's artist can accidentally trigger `1 + 50 = 51` backend/DB calls unless fixed with **DataLoader** (batching + caching).
3. **Harder HTTP caching:** `POST /graphql` doesn't cache in browsers/CDNs as easily as `GET /songs/1`.
4. **Query depth risks:** Deeply nested queries can overload the DB without depth/complexity limits.
5. **Files & Streaming:** Binary uploads and `206 Partial Content` audio/video streaming are awkward in GraphQL and effortless in REST.

---

## 2. RPC vs. gRPC

- **RPC (Remote Procedure Call)** is the **general concept** of calling a function on another server as if it were local (`await api.createOrder({ item: 'book' })`).
- **gRPC** is **Google's specific, high-performance framework** that implements RPC. Other RPC tools include **tRPC** (TypeScript full-stack) and **JSON-RPC** (crypto wallets, IDE servers).

| Feature | Generic RPC (JSON-RPC, tRPC) | gRPC (Google RPC) |
| :--- | :--- | :--- |
| **Data Format** | Usually **JSON** (text) | **Protobuf** (tiny binary) |
| **Transport** | Usually HTTP/1.1 | **HTTP/2** (multiplexed) |
| **Streaming** | Usually 1 request → 1 response | Built-in **2-way streaming** |
| **Languages** | tRPC: TypeScript only | **Cross-language** (`.proto` generates code for Node, Go, Python, Java, etc.) |
| **Browser Support** | Direct | Needs a proxy (**gRPC-Web**) |

---

## 3. Client → Server: When to Use What?

| Choice | Best Used When... |
| :--- | :--- |
| **REST** | Small/medium apps, public APIs, file uploads, audio/video streaming (`206`), easy CDN caching. |
| **tRPC** | One team owning both React/Next.js + Node.js in TypeScript—instant autocomplete, zero schema boilerplate. |
| **GraphQL** | Multiple platforms (Web, iOS, Android, TV) or separate teams needing flexible fields from deeply connected data. |
| **gRPC** | Native mobile apps needing tiny binary payloads/streaming, or **Microservice ↔ Microservice** calls. |

---

## 4. How GraphQL & gRPC Work Together in Microservices

In large systems, you don't pick one over the other—you use **both**:

```text
                        GraphQL (JSON over HTTP)
[ Phone / Web App ] ───────────────────────────────▶ [ API Gateway ]
                                                        │   │   │
                                        gRPC (Protobuf) ▼   ▼   ▼
                                               [ Users ] [ Playlists ] [ Songs ]
```

1. **Front Door (Client → Gateway):** **GraphQL** (or REST) so the browser/mobile app makes **1 trip** and gets only the fields it needs.
2. **Backstage (Gateway → Microservices & Service ↔ Service):** **gRPC** for ultra-fast binary communication, strict `.proto` contracts across languages, and low latency.

---

## 5. Problems with JSON (Why gRPC Uses Protobuf)

JSON is great for browsers and debugging, but has 5 weaknesses at scale:
1. **Large Payload Size:** Repeats key names (`"artistName":`) as text in every single object. Protobuf replaces keys with tiny field numbers (`1`, `2`).
2. **Slower CPU Parsing:** `JSON.parse()` / `JSON.stringify()` burns CPU and memory under heavy microservice traffic.
3. **No Built-in Schema:** Nothing stops a server from accidentally sending `"100"` instead of `100` until runtime crashes.
4. **Missing Data Types:** No native `Date`, `BigInt`, `undefined`, or raw `bytes` (binary must be Base64-encoded, increasing size by ~33%).
5. **Strict Text Syntax:** No comments allowed and trailing commas break parsing.

---

## 6. Protocol Buffers (Protobuf) — Detailed Guide

**Protobuf** (Protocol Buffers) is Google's **binary data format** and **schema language**. Think of it as a super-fast, strictly-typed, compressed replacement for JSON.

### How Protobuf Works (3 Steps)
1. **Define a `.proto` contract** (the shared rulebook):
   ```protobuf
   syntax = "proto3";

   message Song {
     int32 id = 1;
     string title = 2;
     int32 duration_seconds = 3;
     bool is_explicit = 4;
     repeated string tags = 5; // "repeated" = array/list
   }
   ```
2. **Generate or load code:**
   - Using the `protoc` compiler (for Go, Java, Python, C++, TypeScript, etc.) or dynamically in Node.js with `@grpc/proto-loader`.
   - Every service automatically gets typed classes/functions from that single `.proto` file.
3. **Serialize & send binary bytes:**
   - The sender packs `{ id: 1, title: "Tune", ... }` into compact binary bytes.
   - The receiver uses the same `.proto` file to unpack those bytes back into an object.

### Why Do Fields Have Numbers (`= 1`, `= 2`, `= 3`)?
- In JSON, you send the full text key `"duration_seconds"` every single time.
- In Protobuf, the wire format sends **the tiny field number `3`** (just 1 byte!) + the binary value—**never the field name**.
- **Golden Rule:** Never change or reuse a field number in production! If you remove field `3`, mark it `reserved 3;` so old and new services never mix up fields.

### Common Protobuf Data Types
| Protobuf Type | Meaning |
| :--- | :--- |
| `int32` / `int64` | Whole numbers (32-bit / 64-bit) |
| `float` / `double` | Decimal numbers |
| `bool` | `true` / `false` |
| `string` | UTF-8 text |
| `bytes` | Raw binary data (files, audio chunks—no Base64 bloat!) |
| `repeated <type>` | Array / List (e.g., `repeated string tags = 5;`) |
| `enum` | Fixed set of choices (e.g., `enum Role { USER = 0; ADMIN = 1; }`) |
| `map<K, V>` | Key-value dictionary |

### Why Teams Love Protobuf (Pros)
1. **Tiny & Fast:** Often **3–10x smaller** than JSON and much faster to encode/decode (less CPU, less network bandwidth).
2. **Strict Type Safety:** Guarantees `duration_seconds` is always an `int32`, never accidentally `"240"`.
3. **Cross-Language:** A Python AI service, a Go auth service, and a Node.js gateway all share the exact same `.proto` file.
4. **Backward & Forward Compatibility:** You can safely add new fields (e.g., `string album = 6;`) without breaking older clients—old clients simply ignore unknown field numbers.

### Downsides of Protobuf (Cons)
1. **Not Human-Readable:** Raw binary looks like gibberish if you inspect it without the `.proto` schema.
2. **Harder to Debug in Browsers:** You can't just read it in Chrome DevTools Network tab like JSON.
3. **Extra Setup:** Requires managing `.proto` files and code generation/loading steps.

---

## 7. Interview Quick-Hits
- **Practical coding rounds:** ~90% expect **REST** (CRUD routes, pagination, error handling, or streaming).
- **Conceptual / System Design rounds:** Expect **REST vs. GraphQL** (over/under-fetching, N+1 + DataLoader, caching trade-offs), **gRPC vs. REST** for microservices (Protobuf + HTTP/2), and **HTTP `206 Partial Content`** for media streaming.
