# GraphQL & DataLoader Notes

Simple, practical notes explaining **GraphQL**, **Resolvers**, **Context**, and **DataLoader (N+1)** based on the `graphql-grpc-demo` project.

---

## 1. What is GraphQL?

- **REST** is like a **Set Menu** (each URL returns a fixed JSON shape).
- **GraphQL** is like a **Build-Your-Own Bowl** (1 URL `/graphql`, and the client asks for the exact fields it wants).
- **`typeDefs` is static** (the list of all available fields on the server), while **the query is dynamic** (each client picks only what it needs—preventing **over-fetching** and **under-fetching**).

---

## 2. `typeDefs` (The Menu)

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

### Key Parts
- **`type Query`:** Special reserved **front door** for reading data (like `GET` routes in Express). Clients can only call fields listed inside `type Query` (or `type Mutation` for writes).
- **`type Song` / `type Artist`:** Data shapes (like TypeScript `interface`s).
- **`(useBatching: Boolean = true)`:** An input argument (like `?useBatching=true` in REST) that defaults to `true`.
- **`[Song!]!`:** Non-null array of non-null `Song` objects.

---

## 3. `resolvers` (How Apollo Calls Your Functions)

You **do not** call resolvers yourself—**Apollo Server** walks down the client's query and calls matching functions by **type name**.

```js
const resolvers = {
  Query: {
    songs: async (_, { useBatching }, context) => {
      context.useBatching = useBatching;
      const { songs } = await callGrpc(songClient, 'ListSongs', {});
      return songs;
    },
  },

  Song: {
    artist: async (song, _, context) => {
      if (context.useBatching) {
        return context.artistLoader.load(song.artistId);
      }
      return callGrpc(artistClient, 'GetArtist', { id: song.artistId });
    },
  },
};
```

### How `Song.artist` Connects to `Query.songs`
1. `Query.songs` returns an array of 8 songs (`[song1, song2, ...]`).
2. Apollo checks `typeDefs`, sees the return type is **`Song`**, and sees the client asked for `artist`.
3. Apollo internally loops over the 8 songs and looks up **`resolvers["Song"]["artist"]`** for each one, passing that `song` as the first argument!
4. If the client query **doesn't** ask for `artist` (e.g. `{ songs { title } }`), Apollo skips `Song.artist` completely.

### When Do You Need a Resolver?
- **Field already exists on the object** (`song.title`, `artist.name`) → **No resolver needed** (Apollo copies it automatically).
- **Field needs extra fetching/work** (`song.artistId` → full `Artist` object) → **Write a resolver** (`Song.artist`).

### The 3 Resolver Parameters: `(parent, args, context)`
| Parameter | Meaning | Example |
| :--- | :--- | :--- |
| **`parent`** | Object returned by the parent resolver | In `Song.artist(song, ...)`, `song` is `{ id: 's1', artistId: 'a1', ... }`. (`_` = unused) |
| **`args`** | Arguments passed in the query | `{ useBatching }` in `Query.songs` |
| **`context`** | Shared per-request object ("backpack") | Holds `artistLoader` and `useBatching` |

---

## 4. `context` (Per-Request Setup)

```js
await startStandaloneServer(server, {
  listen: { port: 4000 },
  context: async () => ({
    artistLoader: createArtistLoader(),
  }),
});
```
- `context` runs **fresh for every incoming HTTP request**, creating a brand-new `artistLoader` so cached data from one request never leaks into another.

---

## 5. The N+1 Problem & `DataLoader`

When loading **8 songs** with their artists:
- **Without DataLoader (`useBatching: false`):**
  `1` `ListSongs()` call + `8` separate `GetArtist()` calls = **9 gRPC calls** (`1 + N`).
- **With DataLoader (`useBatching: true`):**
  `1` `ListSongs()` call + `1` batched `GetArtistsByIds(["a1", "a2", "a3", "a4"])` call = **2 gRPC calls** (`1 + 1`).

### `gateway/loaders.js`
```js
import DataLoader from 'dataloader';
import { artistClient, callGrpc } from './grpcClients.js';

export function createArtistLoader() {
  return new DataLoader(async (artistIds) => {
    const { artists } = await callGrpc(artistClient, 'GetArtistsByIds', {
      ids: artistIds,
    });

    // DataLoader requires results in the EXACT same length & order as artistIds
    const artistMap = new Map(artists.map((a) => [a.id, a]));
    return artistIds.map((id) => artistMap.get(id) || null);
  });
}
```
- **Why `Map`?** If DataLoader asks for `["a1", "a2"]`, the returned array *must* match that exact order (`[ArtistA1, ArtistA2]`), even if the database/gRPC service returns them in a different order.

---

## 6. Testing in Postman

- **Method:** `POST` → `http://localhost:4000/`
- **Body → GraphQL:**
  ```graphql
  query ($useBatching: Boolean) {
    songs(useBatching: $useBatching) {
      id
      title
      duration
      artist {
        name
        genre
      }
    }
  }
  ```
- **Variables:**
  - `{ "useBatching": true }` → 1 batched call in `artists-service` terminal
  - `{ "useBatching": false }` → 8 separate calls in `artists-service` terminal
