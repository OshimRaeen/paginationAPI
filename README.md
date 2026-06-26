# CodeVector Take-Home Task — Product Browser API

A small backend that lets someone browse ~200,000 products (newest first), filter by category, and paginate through them stably even while data is being added or updated.

---

## Live URLs

- **API:** `https://YOUR-APP.onrender.com`
- **UI:** `https://YOUR-APP.onrender.com` *(or open `frontend/index.html` locally and point it at the API)*

---

## Running Locally

```bash
# 1. Clone and install
cd backend
npm install

# 2. Set up environment
cp .env.example .env
# → Fill in your DATABASE_URL from Neon (neon.tech)

# 3. Create schema + indexes
npm run setup

# 4. Seed 200,000 products (takes ~15s)
npm run seed

# 5. Start server
npm start
```

---

## API

### `GET /products`

Browse products newest first with optional filtering and cursor pagination.

| Param | Type | Description |
|-------|------|-------------|
| `category` | string | Filter by category (optional) |
| `cursor` | string | Opaque pagination cursor from previous response |
| `limit` | number | Results per page (default 20, max 100) |

**Response:**
```json
{
  "products": [...],
  "nextCursor": "eyJjcmVhdGVkX2F0IjoiMjAyNC...",
  "count": 20
}
```

Pass `nextCursor` as the `cursor` param on the next request to get the next page. When `nextCursor` is `null`, you've reached the end.

### `GET /categories`

Returns an array of all distinct category strings.

### `GET /health`

Health check — returns `{ "status": "ok" }`.

---

## What I chose and why

**PostgreSQL** on Neon — it handles structured relational data well, the free tier is generous, and it's what I'd reach for in production. I considered SQLite for simplicity but it doesn't handle concurrent writes as gracefully, which matters here.

**Cursor pagination instead of OFFSET** — this was the core decision. OFFSET-based pagination has a classic problem: if 50 products are inserted while someone is browsing page 3, every subsequent `OFFSET` shifts by 50 rows. The user sees duplicates or skips items entirely, silently. Cursor pagination anchors to a specific `(created_at, id)` pair. When you say "give me rows *before* this point", new inserts at the top don't affect what's below your cursor at all. It's stable by design.

I chose `(created_at DESC, id DESC)` as the cursor fields because the task asks for "newest first" ordering. The `id` acts as a tiebreaker when two products share the same `created_at` timestamp (which happens a lot with bulk seeding). Both fields together uniquely identify a position in the result set.

**Composite indexes** on `(created_at DESC, id DESC)` and `(category, created_at DESC, id DESC)` make the keyset comparison `O(log n)` instead of a full table scan. On 200k rows this is the difference between a <5ms query and a multi-second one.

**Chunked bulk inserts for seeding** — inserting 200k rows one at a time would send 200k round-trips to the database and take many minutes. Building VALUE tuples in memory and flushing in batches of 5,000 keeps it under 15 seconds.

---

## What I'd improve with more time

- **Sign the cursor** — right now the cursor is plain base64 JSON. A client could decode and manipulate it. I'd sign it with HMAC-SHA256 so the server can verify it wasn't tampered with.
- **Rate limiting** — no throttling on the API right now.
- **Proper error boundaries** — the cursor decode currently catches malformed JSON but doesn't validate the shape. I'd add Zod or a simple schema check.
- **Total count** — cursor pagination can't cheaply tell you "you're on page 3 of 10,000". For a real product I'd add an approximate count via `reltuples` from `pg_class`, or a separate count endpoint with a cache.
- **Tests** — I'd write integration tests that seed a small dataset, paginate through it completely, and assert no row appears twice and none are skipped — exactly the correctness guarantee the task asks for.

---

## How I used AI

I used Claude to help with:
- The initial Express boilerplate and `pg` connection setup
- The HTML/CSS for the frontend UI (the task said AI-designed UI is fine)
- Confirming my understanding of the composite `(created_at, id)` cursor logic

Things I worked out myself or where AI was wrong:
- Claude initially suggested using `(created_at, id) < ($1, $2)` as a single composite comparison in the WHERE clause. PostgreSQL doesn't support row constructor comparisons with index scans in all versions, so I expanded it to the explicit `(created_at < $1 OR (created_at = $1 AND id < $2))` form which the query planner handles predictably.
- The decision to use cursor vs offset pagination was my own — I understood why offset breaks under concurrent inserts before writing any code.
- The chunked seed approach (why 5k rows per batch, what happens to memory if you build all 200k params at once) I reasoned through myself.

---

## Project structure

```
backend/
  index.js      ← Express server, pagination logic
  setup.js      ← Creates table + indexes
  seed.js       ← Bulk seeds 200,000 products
  .env.example  ← Environment variable template
  package.json

frontend/
  index.html    ← Single-file product browser UI

README.md
```
