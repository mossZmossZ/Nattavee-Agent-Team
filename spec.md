# Nattavee-Agent-Team — Spec

## 1. Platform Vision

A multi-agent orchestration platform — "run my company with an agent team." A human (the CEO) directs a team of AI agents that plan, code, and communicate, backed by multiple LLM providers, with visibility and control through several interfaces.

The full platform is made up of independent sub-projects. Each gets its own detailed spec and implementation plan when it's built; this document tracks the roadmap and specs sub-project #1 in full.

| # | Sub-project | Purpose | Status |
|---|---|---|---|
| 1 | **CLI + Remote Terminal** | Browser-based terminal to spawn and drive individual Claude Code agent sessions on the server | **Specced below (v1 build target)** |
| 2 | AI Infra Layer (LiteLLM) | Proxy that exposes multiple providers (Claude, DeepSeek, OpenRouter, etc.) behind model aliases (e.g. `claude-deepseek`) | Not started — v1 only defines the env-var contract CLI+Terminal expects from it |
| 3 | Project/agent templating | Scaffolding for creating new agent teams and projects from a template | Not started |
| 4 | Dashboard + Kanban board | Web UI for visibility into agent work and task tracking | Not started |
| 5 | Web chat | Chat-style interface to the agent team (distinct from the raw terminal) | Not started |
| 6 | Git management | How agents interact with repos (branches, commits, PRs) | Not started |
| 7 | Asset management | Storage/tracking of files agents produce | Not started |
| 8 | Skills system | Reusable capabilities agents can invoke | Not started |
| 9 | Notifications & monitoring | Discord/Telegram notifications, centralized Grafana dashboard | Not started |

Sub-projects are built in roughly this order because later pieces (dashboard, notifications) assume agents already exist and can be observed; earlier pieces (infra, terminal) are prerequisites. Order may be revisited as each sub-project completes.

---

## 2. Sub-project #1: CLI + Remote Terminal (v1 scope)

### 2.1 Purpose

A web app that lets the CEO (the user) open a browser tab, spawn a real Claude Code CLI session on the server it's hosted on, and interact with it through a real terminal — as if SSH'd in, but scoped to one agent process per tab. Multiple agents can run concurrently as separate tabs within the app.

### 2.2 Stack

- **Frontend**: React + TypeScript, Vite (`npm run dev`), Tailwind CSS, shadcn/ui, `xterm.js` (+ fit addon) for terminal rendering.
- **Backend**: Python, FastAPI, served with `uvicorn main:app --reload`.
- **Spawned process**: the `claude` CLI itself, launched in a server-side PTY — not a custom agent wrapper.

### 2.3 Architecture

```
Browser (React+Vite, xterm.js)
   │ WebSocket: wss://.../ws/agents/{agent_id}?ticket=<token>
   ▼
FastAPI backend (uvicorn)
   │ in-process session registry: { agent_id → PTY process handle }
   ▼
PTY: `claude --model <alias>`   (cwd = allowlisted project dir, TERM=xterm-256color)
   │ env: ANTHROPIC_BASE_URL, ANTHROPIC_API_KEY, ANTHROPIC_MODEL
   ▼
LiteLLM proxy (external — sub-project #2, not built here)
```

An in-process registry (not an external supervisor like tmux) is sufficient and simplest, because the lifecycle rule is "survive page reload, die on explicit tab close" — there's no requirement to survive a backend restart.

### 2.4 Agent creation

Clicking "+ New Agent" opens a form with three fields, all required:

- **Name** — free-text label for the tab (e.g. `backend-fix`).
- **Working directory** — a path, validated against an allowlisted "projects root" configured on the backend. Requests outside that root are rejected (no arbitrary filesystem access).
- **Model alias** — free-text string for v1 (e.g. `claude-deepseek`). Not validated against a real provider list yet, since the LiteLLM proxy (sub-project #2) doesn't exist; any non-empty string is accepted.

On submit, the backend:
1. Generates an `agent_id`.
2. Allocates a PTY with `TERM=xterm-256color`.
3. Spawns `claude --model <alias>` with cwd set to the chosen directory and env vars `ANTHROPIC_BASE_URL`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL=<alias>` set from server-side config (the LiteLLM stub — see 2.7).
4. Registers `{agent_id → PTY handle}` in the in-process session registry.
5. Returns `agent_id` to the frontend, which opens a new tab and connects its WebSocket.

### 2.5 Session lifecycle

- **Reload**: the frontend reconnects the WebSocket using the `agent_id` it already has. The backend looks it up in the registry and reattaches to the still-running PTY — it does not respawn. Scrollback is preserved by the PTY/terminal buffer.
- **Explicit close** (clicking a tab's × button): frontend sends a close signal over the WebSocket or via `DELETE /agents/{agent_id}`. Backend sends `SIGTERM` to the process group, then `SIGKILL` after a timeout if it hasn't exited, and removes the entry from the registry.
- **Resize**: the xterm.js fit addon detects a size change and sends `{cols, rows}` over the WebSocket; the backend applies it via `TIOCSWINSZ` on the PTY file descriptor.
- **Backend shutdown/restart**: on shutdown, the backend iterates the registry and terminates every child process — nothing should be left orphaned. Note that `uvicorn --reload` restarts the backend on every source change, which kills all running agent sessions as a side effect; this is expected in dev and should be called out in any README/dev docs.

### 2.6 Auth

Browser `WebSocket` connections cannot carry custom headers, so HTTP Basic/Bearer auth cannot protect the WebSocket handshake directly. v1 uses a ticket flow:

1. `POST /login` — normal authenticated HTTP request (single user, password or token check), sets a session cookie.
2. `GET /ws-ticket` — requires the session cookie, returns a short-lived, single-use ticket token.
3. Frontend opens the WebSocket as `wss://.../ws/agents/{agent_id}?ticket=<token>`.
4. Backend validates the ticket during the handshake (checks it's unexpired and unused, then burns it) and additionally checks the `Origin` header matches the expected frontend origin. CORS middleware alone does not protect WebSocket upgrades, so this check is explicit and separate.

### 2.7 LiteLLM stub (contract only)

v1 does not implement the LiteLLM proxy or real provider routing (that's sub-project #2). It only defines the environment variable contract the spawned `claude` process expects, sourced from server-side config for v1 (e.g. a `.env` file or settings table):

| Env var | Purpose |
|---|---|
| `ANTHROPIC_BASE_URL` | Points at the LiteLLM proxy endpoint (or directly at Anthropic if no proxy is configured yet) |
| `ANTHROPIC_API_KEY` | Credential sent as `X-Api-Key` |
| `ANTHROPIC_MODEL` | Set to the agent's chosen model alias |

`claude` is also passed `--model <alias>` explicitly at spawn time (CLI flag takes precedence over the env var per Claude Code's own precedence rules, so either is sufficient — both are set for clarity).

### 2.8 Out of scope for v1

- Real multi-provider routing / LiteLLM implementation (sub-project #2).
- Dashboard, Kanban board, web chat, git management, asset management, skills system, notifications, Grafana monitoring (sub-projects #4–9).
- Multi-user support — v1 is single-user (the CEO).
- Validating model aliases against a real provider list.
- Surviving a backend process restart (only tab-reload persistence is required).

### 2.9 Verification

Manual check (this is infra/UI, not unit-testable business logic):

1. Log in, spawn a new agent with a valid working directory → Claude Code's prompt renders correctly in the xterm.js pane.
2. Resize the browser window → the TUI reflows to the new size.
3. Reload the page → the same agent tab reattaches to the running session with scrollback intact (not a fresh spawn).
4. Close the tab → on the server, `ps aux | grep claude` shows no orphaned process for that agent.
5. Attempt to spawn an agent with a working directory outside the allowlisted projects root → request is rejected.
6. Open the WebSocket URL directly without a valid ticket → connection is rejected.
