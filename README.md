# CortexAI

A multi-agent AI chat app. A LangGraph router sends each message to a chat, coding, web search
or image agent, and text replies stream to the browser. A portfolio project, not a production
service.

## Architecture

```text
React (Vite) --> Gateway (Express) --> Auth service --> Firebase, MongoDB, Redis (sessions)
                        |-----------> Chat service  --> MongoDB (conversations, messages)
                        `-----------> Agent service --> LangGraph --> Groq / OpenRouter / Tavily
                                            `-------> Chat service (history, saving replies)
```

- **Identity.** The gateway looks up the session cookie in Redis and sets the user ID itself,
  overwriting anything the client sends. Chat and agent only accept it with `INTERNAL_SECRET`.
- **Ownership.** Every conversation read or write is filtered by owner. Someone else's ID and a
  missing ID both return 404.
- **History.** MongoDB is the only source of truth. Each request sends the model at most the
  last 20 messages and 24,000 characters.
- **Streaming.** The agent service emits Server-Sent Events (`status`, `token`, `done`,
  `error`) and the gateway pipes them through.

## Features

- Google sign-in (Firebase) with Redis-backed sessions
- Streaming chat with conversation memory
- Web search answers (Tavily)
- Code generation with a live sandboxed preview, and follow-up edits to the same project
- Image generation (Pollinations, stored in S3; needs AWS settings)

## Setup with Docker

1. `cp .env.example .env` and fill it in.
2. In the Firebase console, download a service account key and save it as
   `backend/services/auth/serviceAccountKey.json` (ignored by Git). It must belong to the same
   project as `frontend/vite-project/src/utils/firebase.js`.
3. `docker compose up --build`
4. Open http://localhost:5173

## Setup without Docker

Needs Node 22, MongoDB and Redis.

```bash
cd backend && npm run install:all
```

Create a `.env` in each folder:

| Folder | Variables |
|---|---|
| `backend/gateway` | `PORT=3000` `FRONTEND_URL=http://localhost:5173` `AUTH_SERVICE=http://localhost:3001` `CHAT_SERVICE=http://localhost:3002` `AGENT_SERVICE=http://localhost:3003` `REDIS_URL` `INTERNAL_SECRET` |
| `backend/services/auth` | `PORT=3001` `MONGODB_URI` `REDIS_URL` |
| `backend/services/chat` | `PORT=3002` `MONGODB_URI` `INTERNAL_SECRET` |
| `backend/services/agent` | `PORT=3003` `CHAT_SERVICE=http://localhost:3002` `INTERNAL_SECRET` plus the API and AWS keys |
| `frontend/vite-project` | `VITE_SERVER_URL=http://localhost:3000` `VITE_FIREBASE_API_KEY` |

`INTERNAL_SECRET` must be identical in gateway, chat and agent. Then run `npm run dev` in each
of the four backend folders and in `frontend/vite-project`.

## Tests

Tests need MongoDB and Redis running (`docker compose up -d mongo redis` works once `.env` is
filled in).

```bash
cd backend && npm run install:all && npm test
```

**Real:** gateway, chat and agent apps, the LangGraph graph, MongoDB and Redis.
**Faked:** every LLM and Tavily. **Bypassed:** Firebase login (sessions are written to Redis).
The auth service, image generation and S3 have no automated tests. Each run uses a temporary
database and short-lived Redis keys.

## Limitations

- Model quality, routing accuracy and provider errors are not covered by tests.
- Coding follow-ups use the latest project among the last 20 messages; very large projects
  cannot be edited.
- Code generation shows progress only, not tokens.
- A failed or abandoned reply is not saved; the prompt is.
- Image links expire after 24 hours.
- No rate limiting, file upload or HTTPS setup. Services share one secret.
- Cookies are not `Secure` unless `COOKIE_SECURE=true` (set it behind HTTPS).
