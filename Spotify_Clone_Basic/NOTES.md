# Audio Streaming & Node.js Streams Notes

Quick reference notes from building the **Spotify Clone Basic** audio streaming backend and frontend.

---

## 1. Buffered vs. Streaming Responses

| Aspect | Buffered Response | Streaming Response |
| :--- | :--- | :--- |
| **How it works** | Builds the entire payload in RAM before sending | Sends data in chunks as it is read/generated |
| **Time to First Byte (TTFB)** | Slower (waits for full payload) | Fast (starts sending immediately) |
| **Memory Usage** | High (holds entire payload in memory) | Low / constant (only holds current chunk) |
| **Error Handling** | Clean (`4xx`/`5xx` before sending body) | Harder (`200`/`206` headers already sent) |

### When to use **Buffered**
- Standard REST / GraphQL JSON APIs (user profiles, form submissions, auth, payments)
- Small static assets and CDN-cached responses where `Content-Length` / `ETag` matter
- Atomic operations where partial data shouldn't be sent on failure

### When to use **Streaming**
- **Audio & Video playback** (instant start + seeking)
- **Large file downloads / exports** (500 MB CSV/PDF/ZIP without blowing up server RAM)
- **AI / LLM responses** (token-by-token text output)
- **Live feeds & logs** (dashboards, build logs, notifications)

---

## 2. Raw HTTP Streaming vs. SSE (Server-Sent Events)

**SSE is a type of HTTP streaming** (`Content-Type: text/event-stream`) with a built-in text event format (`data: ...\n\n`) and browser auto-reconnect (`EventSource`).

- **Use SSE** for discrete real-time text/JSON events: AI chat tokens, live notifications, job progress updates.
- **Use Raw HTTP Streaming** for continuous binary or large payloads: MP3/MP4 media, file downloads, NDJSON bulk sync, streaming HTML (SSR).
- **Use WebSockets** when you need **two-way** real-time communication (chat apps, multiplayer games).

---

## 3. Node.js Streams

### `fs.createReadStream()` vs `fs.ReadStream`
- **`fs.ReadStream`** is the **class** (blueprint) extending `stream.Readable`.
- **`fs.createReadStream(path, options)`** is the **factory function** you call to create and get back a `fs.ReadStream` instance.

### Stream Types
- **Readable:** Data source you read from (e.g., `fs.createReadStream()`, HTTP `req`).
- **Writable:** Destination you write to (e.g., `fs.createWriteStream()`, HTTP `res`).
- **Duplex:** Has both an independent Readable and Writable side on one object (e.g., `net.Socket`, WebSockets).
- **Transform:** A special Duplex stream where output is a modified version of input (e.g., `zlib.createGzip()`).

### How `readStream.pipe(writeStream)` Works
Only **Readable** (and Duplex/Transform) streams have `.pipe()`. Pure Writable streams cannot call `.pipe()`—they are passed *inside* `.pipe(writeStream)`.

Under the hood, `.pipe()` handles **backpressure** (speed mismatch between fast disk reads and slower network writes):
1. Listens for `'data'` chunks from `readStream` and calls `writeStream.write(chunk)`.
2. If `writeStream` buffer is full (`.write()` returns `false`), it calls `readStream.pause()`.
3. When `writeStream` flushes and emits `'drain'`, it calls `readStream.resume()`.
4. When `readStream` emits `'end'`, it calls `writeStream.end()`.

### `highWaterMark` vs. HTTP Requests
- `highWaterMark` (default `64 * 1024` = 64 KB for `fs.createReadStream`) sets how many bytes Node.js reads from disk at a time **inside a single HTTP response**.
- It does **not** split one HTTP response into multiple network requests.

---

## 4. Partial Content (`HTTP 206`) & Audio Seeking

When an `<audio>` element plays or seeks, the browser sends a `Range` header (e.g., `Range: bytes=65536-`).

### Key Headers
- **Request:** `Range: bytes=<start>-<end>` (if `<end>` is omitted, it means until the end of the file).
- **Response Status:** `206 Partial Content` (or `416 Range Not Satisfiable` if out of bounds).
- **Response Headers:**
  - `Content-Range: bytes <start>-<end>/<totalSize>`
  - `Accept-Ranges: bytes`
  - `Content-Length: <end - start + 1>`
  - `Content-Type: audio/mpeg`

### Getting File Size (`statSync` vs `fs.promises.stat`)
- `fs.statSync(path)` reads file metadata (including `stat.size` in bytes) synchronously without reading file contents.
- For production servers, prefer async `await fs.promises.stat(path)` so it doesn't block the event loop.

### Parsing the `Range` Header
```ts
const [start, end] = range.replace('bytes=', '').split('-');
const startRange = parseInt(start || '0', 10);
const endRange = end ? parseInt(end, 10) : fileSize - 1;
```
> **Note:** If the audio file is small (e.g., ~415 KB), the browser buffers the whole file in 1–2 requests, so seeking afterwards plays from local cache without new network requests. To force smaller HTTP `206` chunks, cap `endRange` with `Math.min(startRange + MAX_CHUNK - 1, fileSize - 1)`.

### Common Gotchas Fixed
1. **Create a fresh stream per request** inside `app.get('/song', ...)`—a stream can only be consumed once.
2. **Use `import.meta.dirname`** with `path.resolve(...)` so the MP3 path resolves relative to `app.ts`, regardless of where `node` is launched.
3. **Pass `{ start: startRange, end: endRange }`** to `fs.createReadStream` so seeking actually jumps to the requested byte offset.
4. **Always include an `else` branch** returning `200 OK` when no `Range` header is present.
