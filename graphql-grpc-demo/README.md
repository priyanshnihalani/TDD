# Mini Music Catalog — GraphQL + gRPC + DataLoader (N+1 Demo)

A learning-focused full-stack mini-project that demonstrates how **React**, **GraphQL**, **gRPC**, and **DataLoader** work together in a microservices architecture—including a live demonstration of the **N+1 Query Problem** and how to fix it.

---

## 1. Architecture Overview

```text
                        GraphQL over HTTP
[ React Frontend ] ──────────────────────────▶ [ GraphQL API Gateway ]
  (Vite, :5173)                                   (Apollo Server, :4000)
                                                     │              │
                                      gRPC (HTTP/2)  │              │  gRPC (HTTP/2)
                                                     ▼              ▼
                                          [ Songs Service ]   [ Artists Service ]
                                           (gRPC, :50051)       (gRPC, :50052)
```

### How Data Flows
1. **React Frontend** sends **1 GraphQL query** to the GraphQL Gateway asking for songs and their artist details.
2. **GraphQL Gateway** acts as a gRPC client and calls:
   - `Songs Service` (`:50051`) to get the list of songs.
   - `Artists Service` (`:50052`) to get the artist info for each song.
3. **gRPC Services** respond using fast binary **Protocol Buffers (`.proto`)** over HTTP/2.
4. **GraphQL Gateway** combines the results into **1 clean JSON response** and sends it back to React.

---

## 2. Planned Folder Structure

```text
graphql-grpc-demo/
├── README.md
├── protos/
│   ├── song.proto                # gRPC contract for Songs Service
│   └── artist.proto              # gRPC contract for Artists Service
├── services/
│   ├── songs-service/            # Node.js gRPC server (:50051)
│   │   ├── package.json
│   │   └── index.js
│   └── artists-service/          # Node.js gRPC server (:50052)
│       ├── package.json
│       └── index.js
├── gateway/                      # Node.js GraphQL Gateway (:4000)
│   ├── package.json
│   ├── index.js
│   ├── schema.js                 # GraphQL typeDefs & resolvers
│   └── loaders.js                # DataLoader for batching gRPC calls
└── frontend/                     # React + Vite app (:5173)
    ├── package.json
    └── src/
        ├── App.jsx
        └── main.jsx
```

---

## 3. Service Contracts (`.proto` & GraphQL)

### `protos/song.proto`
Defines the Songs microservice:
- `ListSongs(Empty) returns (SongList)` — returns 10 songs, each with `id`, `title`, `duration`, and `artistId`.

### `protos/artist.proto`
Defines the Artists microservice with **both single and batch** methods:
- `GetArtist(ArtistRequest) returns (Artist)` — fetches **1** artist by `id` (used to demonstrate the N+1 problem).
- `GetArtistsByIds(ArtistIdsRequest) returns (ArtistList)` — fetches **many** artists in a single gRPC call (used by DataLoader).

### GraphQL Schema (`gateway/schema.js`)
```graphql
type Artist {
  id: ID!
  name: String!
  genre: String!
}

type Song {
  id: ID!
  title: String!
  duration: String!
  artist: Artist!
}

type Query {
  songs(useBatching: Boolean = true): [Song!]!
}
```

---

## 4. The N+1 Problem (And How DataLoader Fixes It)

Suppose the React app runs this GraphQL query to load 10 songs with their artists:

```graphql
query {
  songs {
    id
    title
    artist {
      name
      genre
    }
  }
}
```

### Without DataLoader (`useBatching: false`) — **11 gRPC Calls (N+1)**
1. `Query.songs` calls `ListSongs()` → **1 gRPC call** (returns 10 songs).
2. GraphQL runs the `Song.artist` resolver **once per song** (10 times):
   - Song 1 → `GetArtist("a1")`
   - Song 2 → `GetArtist("a2")`
   - ...
   - Song 10 → `GetArtist("a1")` *(even repeats artists!)*
3. **Total:** `1 + 10 = 11` gRPC calls! For 1,000 songs, this would fire **1,001** calls.

### With DataLoader (`useBatching: true`) — **2 gRPC Calls**
1. `Query.songs` calls `ListSongs()` → **1 gRPC call** (returns 10 songs).
2. `Song.artist` calls `artistLoader.load(song.artistId)`.
3. **DataLoader** waits until the current event-loop tick finishes, collects all requested IDs (`["a1", "a2", ...]`), **deduplicates** them, and fires **1 single** `GetArtistsByIds([...])` gRPC call.
4. **Total:** `1 + 1 = 2` gRPC calls, no matter how many songs are returned!

---

## 5. React Frontend Features

- **Mode Toggle:** Switch between **N+1 Mode (Unbatched)** and **DataLoader Mode (Batched)**.
- **Live Metrics Panel:** Displays:
  - Total gRPC calls made for the request (`11` vs `2`)
  - Total response time (ms)
  - Number of duplicate artist lookups avoided
- **Query Inspector:** Shows the exact GraphQL query being sent to the gateway.

---

## 6. Key Concepts Covered

| Concept | Where You'll See It |
| :--- | :--- |
| **gRPC & Protobuf** | `protos/*.proto` + `songs-service` & `artists-service` |
| **API Gateway Pattern** | `gateway/` calling multiple internal gRPC services |
| **GraphQL Schema & Resolvers** | `gateway/schema.js` stitching data from 2 services into 1 JSON |
| **Over-fetching / Under-fetching** | Querying `songs { title }` skips `Artists Service` completely! |
| **N+1 Query Problem** | Unbatched `Song.artist` resolver firing `N` separate gRPC calls |
| **DataLoader (Batching + Caching)** | `gateway/loaders.js` grouping all `artistId`s into 1 batch call |

---

## 7. Tech Stack

- **Microservices:** Node.js, `@grpc/grpc-js`, `@grpc/proto-loader`
- **GraphQL Gateway:** Node.js, `@apollo/server`, `graphql`, `dataloader`
- **Frontend:** React, Vite
