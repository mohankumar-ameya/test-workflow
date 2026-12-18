# test-workflow

Todo List REST API (Node + Express, JSON file storage).

## Run

Requires Node.js 20.19 or newer.

```bash
npm install
npm start        # listens on http://localhost:3000
npm test         # Vitest + supertest; uses temp files, never touches data/
```

## Environment variables

| Variable    | Default              | Notes                                         |
|-------------|----------------------|-----------------------------------------------|
| `PORT`      | `3000`               | Integer 1–65535. Invalid value: exit code 1.  |
| `DATA_FILE` | `./data/todos.json`  | Created with `[]` (and its folder) if missing. |

If `DATA_FILE` exists but is not a valid JSON array of todos, the server
prints an error and exits with code 1. It never overwrites that file.

## API

A todo: `{ "id": "<uuid>", "title": "string", "done": false, "createdAt": "<ISO-8601 UTC>" }`

| Method | Path          | Body                                 | Success          |
|--------|---------------|--------------------------------------|------------------|
| POST   | `/todos`      | `{ "title": string, "done"?: bool }` | 201 todo         |
| GET    | `/todos`      | —                                    | 200 todo[] (oldest first) |
| GET    | `/todos/:id`  | —                                    | 200 todo         |
| PATCH  | `/todos/:id`  | `{ "title"?: string, "done"?: bool }` (at least one) | 200 todo |
| DELETE | `/todos/:id`  | —                                    | 204, no body     |

Rules: `title` is trimmed and must be 1–200 characters. No type coercion.
Unknown or read-only fields (`id`, `createdAt`, ...) are rejected.

Errors always have this shape:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "\"title\" must not be empty" } }
```

| HTTP | `code`              | When                                       |
|------|---------------------|--------------------------------------------|
| 400  | `INVALID_JSON`      | Body is not valid JSON                     |
| 400  | `VALIDATION_ERROR`  | Bad or missing field; message names it     |
| 404  | `NOT_FOUND`         | Unknown todo id or unknown route           |
| 413  | `PAYLOAD_TOO_LARGE` | Body over 10 KB                            |
| 500  | `INTERNAL_ERROR`    | File read/write failure (no details shown) |

## curl examples

```bash
# Create
curl -s -X POST localhost:3000/todos -H 'Content-Type: application/json' -d '{"title":"Buy milk"}'

# List
curl -s localhost:3000/todos

# Get one
curl -s localhost:3000/todos/<id>

# Mark done
curl -s -X PATCH localhost:3000/todos/<id> -H 'Content-Type: application/json' -d '{"done":true}'

# Delete
curl -s -i -X DELETE localhost:3000/todos/<id>
```

## Limits

- One process only. Writes are serialized by an in-process queue; running
  several server processes on the same `DATA_FILE` can lose updates.
- No auth, pagination or filtering (out of scope for v1).
