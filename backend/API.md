# Backend API — reference for the frontend (Phase 1.5)

What the backend (1.1–1.4, 1.6) actually exposes, so the frontend can be built against it without
re-reading the source. Full behavioral spec is `spec.md` §2; this is the wire contract.

Run it: `cd backend && python3 -m uvicorn main:app --reload` → `http://127.0.0.1:8000`.

## 0. The one thing every request needs

All auth is cookie-based. Every `fetch()` call to this backend must include
`credentials: "include"` or the session cookie won't be sent/stored. The dev frontend must run on
exactly `http://localhost:5173` (or whatever `FRONTEND_ORIGIN` is set to in `backend/.env`) — both
CORS and the WebSocket origin check reject anything else.

## 1. Auth flow

### `POST /login`

```json
// request
{ "token": "<AUTH_TOKEN from backend/.env>" }
```

- `200 {"status": "ok"}` + sets an `httponly` session cookie (7-day expiry).
- `401` on a wrong token.

The frontend needs a login screen that takes this token as input — there's no username, single
user only.

### `GET /ws-ticket`

Requires the session cookie (i.e. call after `/login`). Returns a **single-use, 30-second** ticket
needed to open a terminal WebSocket:

```json
{ "ticket": "aBc123..." }
```

- `401` if not logged in.
- Call this **fresh, right before opening each WebSocket** — a ticket used once (or older than
  30s) is rejected. Don't cache/reuse it.

## 2. Agent (session) lifecycle

All `/agents` routes require the session cookie.

### `POST /agents` — spawn a new agent

```json
// request — all three required, non-empty
{
  "name": "backend-fix",
  "working_directory": "/absolute/path/inside/PROJECTS_ROOT",
  "model_alias": "claude-deepseek"
}
```

```json
// 200 response
{ "agent_id": "421b7777-86d0-4d85-8b2c-5d07d1d627c5" }
```

- `400` if any field is empty, or if `working_directory` resolves outside the server's allowlisted
  `PROJECTS_ROOT` (symlinks/`..` included — it's checked via `realpath`).
- `model_alias` is **not validated** against any provider list in v1 — any non-empty string is
  accepted (Phase 2/LiteLLM will change this later; don't build alias validation into the frontend).
- This is what "+ New Agent" submits. Response's `agent_id` is what the new tab is keyed on —
  store it (e.g. in the tab's state / a URL param) so a page reload can reattach.

### `DELETE /agents/{agent_id}` — kill an agent

- `200 {"status": "terminated"}` — backend sends SIGTERM, escalates to SIGKILL after 5s.
- `404` if the id doesn't exist (already gone, or never existed).
- **This is what closing a tab's × should call.** (A `{"type":"close"}` WebSocket message was
  considered but deliberately not built — DELETE is the one tested, supported way to terminate.)

## 3. Terminal WebSocket

`GET /ws/agents/{agent_id}?ticket=<ticket from /ws-ticket>`

Browsers set the `Origin` header automatically on WebSocket handshakes — you don't set it
yourself, it just needs to be true that the page is served from `FRONTEND_ORIGIN`.

The handshake is rejected outright (HTTP 403, no ASGI `accept()`) if:
- `Origin` doesn't match `FRONTEND_ORIGIN`,
- `ticket` is missing, already used, or expired.

On success, the socket is accepted and immediately sends any buffered backlog (see below) before
streaming live.

### Server → client (binary frames only)

Raw PTY output bytes — literally what `claude`'s TUI writes, ANSI escapes included. Feed each
binary frame straight into `xterm.js`'s `term.write(data)`. Two sources, same framing:

1. **Backlog replay** — on connect (fresh *or* reattach after reload), the backend immediately
   sends up to the last 256KB of output the session has produced, so a reloaded tab isn't blank.
   This is a backend-side ring buffer, not real PTY scrollback (see the note in `task.md` §1.3) —
   it's why reload-reattach works at all.
2. **Live stream** — after the backlog, ongoing output streams as further binary frames.

There's no separator between "backlog" and "live" — just write every binary frame you receive to
the terminal in order and it reproduces the session correctly, including the reload case.

### Client → server (text frames, JSON)

Two message shapes, nothing else is handled:

```json
{ "type": "input", "data": "ls -la\n" }
```
Raw keystrokes/paste content from `xterm.js`'s `onData` callback — send the string through as-is,
newlines included.

```json
{ "type": "resize", "cols": 120, "rows": 40 }
```
Send whenever `xterm.js`'s fit addon detects a size change. Both fields must be integers or the
message is silently ignored.

There is no `close` message type — use `DELETE /agents/{agent_id}` to terminate (see above).

### Reconnect semantics (reload)

The backend does **not** respawn on reconnect — it looks `agent_id` up in its in-memory registry
and reattaches to the still-running PTY. Practical implications for the frontend:

- Persist `agent_id` per tab (not just in React state) so a browser reload can reconnect to the
  same session instead of losing it.
- If the backend process itself restarted (e.g. `--reload` picked up a source change), the
  registry is gone and the `agent_id` is dead — the WebSocket will simply fail to find a session.
  There's no special error code for this yet; a closed/failed connection with no valid session is
  the signal. This is expected in dev (see `task.md` §1.7) and out of scope to paper over.

## 4. Everything else

- `GET /health` → `{"status": "ok"}`, unauthenticated. Useful for a "backend reachable" check.
- No endpoints exist for listing/enumerating agents — the frontend is the source of truth for
  which tabs/agent_ids exist (it's what persists them across reload). There is no `GET /agents`.

## 5. Not built yet (don't assume these work)

- No real multi-provider routing — `ANTHROPIC_API_KEY`/`ANTHROPIC_BASE_URL` point wherever
  `backend/.env` says (placeholder values won't authenticate against Anthropic).
- No multi-user support — one shared `AUTH_TOKEN` for everyone who has it.
- Surviving a backend restart is out of scope (see above).
