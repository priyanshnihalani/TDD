# gRPC & Protobuf (`.proto`) Notes

Simple, practical notes explaining **gRPC** and **`.proto` files** based on the `graphql-grpc-demo` project.

---

## 1. What is gRPC?

- **RPC (Remote Procedure Call):** Calling a function on another server as if it were a local function in your code.
- **gRPC (Google RPC):** Google's high-performance RPC framework.
  - Uses **HTTP/2** (fast, supports multiplexing and streaming).
  - Uses **Protocol Buffers (Protobuf)** instead of JSON (tiny binary data, 3–10x smaller and faster to parse).
  - Best for **Backend ↔ Backend (Microservices)** and native mobile apps. *(Browsers need a proxy like gRPC-Web.)*

---

## 2. What is a `.proto` File?

A `.proto` file is the **shared contract / rulebook** between a gRPC server and client. Both sides load the exact same `.proto` file so they agree on:
1. What **functions (`rpc`)** can be called.
2. What **data shapes (`message`)** go in and come out.

### Key Keywords in `.proto`

| Keyword | Simple Meaning | Example |
| :--- | :--- | :--- |
| `syntax = "proto3";` | Use version 3 of Protobuf | `syntax = "proto3";` |
| `package` | Namespace to avoid name collisions | `package song;` |
| `service` | Group of remote functions (like a controller) | `service SongService { ... }` |
| `rpc` | One remote function (input → output) | `rpc ListSongs (Empty) returns (SongList);` |
| `message` | Data shape (like a TypeScript `interface`) | `message Song { string id = 1; }` |
| `repeated` | An array / list | `repeated Song songs = 1;` (`Song[]`) |

### Why Do Fields Have Numbers (`= 1`, `= 2`, `= 3`)?
- JSON sends full key names as text (`"title"`, `"duration"`) in every item.
- Protobuf sends **only the field number (`1`, `2`, `3`)** + binary value—never the key name.
- **Rule:** Never change or reuse a field number once in production.

---

## 3. Our Project's `.proto` Files

### `protos/song.proto`
- Exposes **1** RPC: `ListSongs(Empty) returns (SongList)`
- Returns all songs, each having `id`, `title`, `duration`, and `artistId`.

### `protos/artist.proto`
- Exposes **2** RPCs so we can compare **N+1** vs. **DataLoader**:
  1. `GetArtist(ArtistRequest) returns (Artist)` → fetches **1** artist by `id` (used in N+1 mode).
  2. `GetArtistsByIds(ArtistIdsRequest) returns (ArtistList)` → fetches **many** artists at once (used by DataLoader).

---

## 4. How a gRPC Server Works in Node.js

```js
// 1. Load the .proto contract
const packageDef = protoLoader.loadSync(PROTO_PATH);
const songProto = grpc.loadPackageDefinition(packageDef).song;

// 2. Implement the RPC function
function listSongs(call, callback) {
  // call     ≈ req in Express (input is in call.request)
  // callback ≈ res in Express (error-first: callback(error, response))
  callback(null, { songs: SONGS });
}

// 3. Create & start the server
const server = new grpc.Server();
server.addService(songProto.SongService.service, { ListSongs: listSongs });

server.bindAsync('0.0.0.0:50051', grpc.ServerCredentials.createInsecure(), () => {
  console.log('Songs gRPC Service running on port 50051');
});
```

### Important Terms
- **`call`:** Like `req` in Express—holds incoming data in `call.request` (e.g., `call.request.id`).
- **`callback(null, data)`:** Error-first callback (like `res.json(data)`). First argument is `null` when there is no error; second argument is the response object.
- **`createInsecure()`:** Runs plain HTTP/2 locally without SSL/TLS certificates (in production, use SSL credentials).

---

## 5. How a gRPC Client Works in Node.js (in `gateway/grpcClients.js`)

```js
// Connect to the gRPC server
export const songClient = new songProto.SongService(
  'localhost:50051',
  grpc.credentials.createInsecure()
);

// Wrap gRPC's callback into a Promise so we can use async/await
export const callGrpc = (client, method, payload = {}) =>
  new Promise((resolve, reject) => {
    client[method](payload, (err, res) => {
      if (err) reject(err);
      else resolve(res);
    });
  });
```
Now any GraphQL resolver can simply run:
```js
const { songs } = await callGrpc(songClient, 'ListSongs', {});
```
