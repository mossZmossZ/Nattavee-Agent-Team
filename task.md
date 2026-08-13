# Nattavee-Agent-Team — Phases & Scope of Work

Working tracker for the platform build. `spec.md` is the source of truth for *what* is being
built; this file tracks *phases, scope, and progress*. Where the two disagree, `spec.md` wins —
fix this file rather than the spec.

**Status marks:** `[ ]` not started · `[~]` in progress · `[x]` done

**Before starting any phase that isn't yet specced** (phases 2–9): run `superpowers:brainstorming`
with the user first — classify scope, ask questions, design, get approval — then write that
phase's overview and work items back into this file before any code is written. No phase begins
from an unwritten design.

---

## Phase overview

| # | Phase | Purpose | Status |
|---|---|---|---|
| 1 | **CLI + Remote Terminal** | Browser-based terminal to spawn and drive individual Claude Code agent sessions on the server | `[~]` backend + frontend built, 1.7 verification pending |
| 2 | AI Infra Layer (LiteLLM) | Proxy exposing multiple providers behind model aliases (e.g. `claude-deepseek`) | `[ ]` not specced |
| 3 | Project/agent templating | Scaffolding for creating new agent teams and projects from a template | `[ ]` not specced |
| 4 | Dashboard + Kanban board | Web UI for visibility into agent work and task tracking | `[ ]` not specced |
| 5 | Web chat | Chat-style interface to the agent team, distinct from the raw terminal | `[ ]` not specced |
| 6 | Git management | How agents interact with repos — branches, commits, PRs | `[ ]` not specced |
| 7 | Asset management | Storage and tracking of files agents produce | `[ ]` not specced |
| 8 | Skills system | Reusable capabilities agents can invoke | `[ ]` not specced |
| 9 | Notifications & monitoring | Discord/Telegram notifications, centralized Grafana dashboard | `[ ]` not specced |

Order is roughly dependency-driven: later phases assume agents already exist and can be observed.
Revisit the ordering as each phase completes.

---

## Phase 1 — CLI + Remote Terminal (v1)

**Overview.** A web app where the user opens a browser tab, spawns a real `claude` CLI session in
a server-side PTY, and drives it through a real terminal — as if SSH'd in, but scoped to one agent
process per tab. Multiple agents run concurrently as separate tabs. Sessions survive a page reload
and die on explicit tab close.

Fully specced in `spec.md` §2. Every item below traces to a spec section; don't re-derive
architecture while implementing.

### 1.1 Scaffold + config contract — `[x]`

*Scope (§2.2, §2.7):* FastAPI backend skeleton runnable under `uvicorn`; Vite + React + TypeScript
frontend with Tailwind and shadcn/ui installed. Server-side config supplying `ANTHROPIC_BASE_URL`,
`ANTHROPIC_API_KEY`, and the allowlisted projects root. No LiteLLM proxy — the env-var contract
only.

*Done when:* both dev servers start clean, and the backend reads all three config values from a
`.env` at startup and fails loudly if any is missing.

**Correction:** this was marked done before the `frontend/` scaffold actually existed in the repo —
only the backend half had landed. The Vite + React + TypeScript + Tailwind + shadcn/ui scaffold was
actually created as part of 1.5's work below; both dev servers now start clean.

### 1.2 Auth — `[x]`

*Scope (§2.6 steps 1–2):* `POST /login` — single-user password/token check, sets a session cookie.
`GET /ws-ticket` — requires that cookie, returns a short-lived single-use ticket token.

*Done when:* login sets the cookie; `/ws-ticket` returns a token with the cookie and 401s without
it; a ticket is rejected on second use and after expiry.

### 1.3 Session registry + PTY spawn — `[x]`

*Scope (§2.4):* `POST /agents` taking name, working directory, and model alias (all required).
Working directory validated against the allowlisted projects root — reject anything outside it.
Allocate a PTY with `TERM=xterm-256color`, spawn `claude --model <alias>` with cwd set and the
three env vars applied, register `{agent_id → PTY handle}` in an in-process registry, return
`agent_id`.

*Done when:* a valid request returns an `agent_id` and a live `claude` process is visible in `ps`;
a directory outside the projects root is rejected.

**Correction to spec.md §2.5:** a PTY has no scrollback of its own — that's a terminal-emulator
concept. To satisfy this phase's own "reload reattaches with scrollback intact" requirement, each
session starts a reader thread at spawn time (so output is drained even with no client attached)
that feeds a bounded in-memory ring buffer (last 256KB), replayed to the client on (re)connect
before live streaming resumes.

### 1.4 WebSocket transport — `[x]`

*Scope (§2.5, §2.6 steps 3–4):* `GET /ws/agents/{agent_id}?ticket=<token>`. During the handshake:
validate and burn the ticket, and check the `Origin` header against the expected frontend origin
(CORS middleware does not cover WebSocket upgrades — this check is explicit and separate). Then
stream PTY output to the client and client input to the PTY, and apply `{cols, rows}` resize
messages via `TIOCSWINSZ` on the PTY fd.

*Done when:* keystrokes reach the CLI and its output renders back; the connection is rejected with
a missing, expired, reused, or wrong-origin ticket.

*Verified via a `bash` PTY (round-trip plus a 2000-line reattach race with zero gaps and zero
duplicates); the `claude` TUI render check is deferred to 1.5/1.7, which need a real
`ANTHROPIC_API_KEY`.*

### 1.5 Frontend terminal UI — `[~]`

*Scope (§2.4, §2.5):* Tab bar with a "+ New Agent" form (name, working directory, model alias —
all required). Each tab renders an `xterm.js` pane with the fit addon, connects its own WebSocket,
and reconnects using the `agent_id` it already holds after a reload. Tabs have a × close control.

*Invoke `/hallmark` before building this* — per `CLAUDE.md`, design comes before UI code, not after.

*Done when:* the Claude Code TUI renders correctly, resizing the window reflows it, and a page
reload reattaches to the same session with scrollback intact rather than spawning a new one.

**Built (2026-08-13), styled with Hallmark's Hum theme, `frontend/`:**
- Vite + React + TypeScript + Tailwind + shadcn/ui scaffold, `xterm.js` + fit addon, React Router.
- Full-screen login gate (`POST /login`, session-probe via `GET /ws-ticket`).
- SaaS-shell layout (navbar + sidebar) instead of a literal browser-tab bar, per user direction
  during `/grill-me` — sidebar session rows are the "tabs": one `xterm.js` pane + WebSocket per
  session, kept mounted (not unmounted) across route navigation so background sessions keep
  running, matching spec.md §2.4's "multiple agents run concurrently."
- "+ New Agent" modal (shadcn `Dialog`), `localStorage`-backed session persistence for
  reload-reattach (the backend has no `GET /agents`, so the frontend is the source of truth for
  which tabs exist, per `backend/API.md` §4).
- Dashboard page — real session overview from the same `localStorage` state, no invented metrics.
- 7 stub pages for phases 2, 3, 5–9 — styled empty states quoting `spec.md` §1 verbatim, no
  invented data models (also a user-directed addition beyond this section's literal scope).

**Verified manually in-browser:** login, real `claude` CLI spawn + TUI render, reload-reattach with
scrollback intact (including across a dev-server hot-reload), clean close via `DELETE /agents/{id}`
with **no orphaned process** (`ps aux` confirmed twice), the out-of-root/nonexistent-directory 400
rejection surfacing in the form, no `xterm.js` double-mount under React StrictMode.

Resize reflow was partially verified by shrinking the terminal container's DOM box directly (the
sandboxed browser session couldn't resize its actual OS window — `resize_window` reported success
but `window.innerWidth` never changed): a large shrink (1661px → 378px viewport) correctly
propagated through `ResizeObserver → fitAddon.fit() → term.resize()` and the WS resize send. A
second, smaller shrink immediately after didn't visibly retrigger within ~1.6s — plausibly
`ResizeObserver` coalescing back-to-back synthetic mutations rather than a real bug, but this
wasn't isolated further. **Carry into 1.7:** re-verify resize by actually dragging the browser
window, and check the 320/375/414/768px mobile breakpoints (implemented per Hallmark's responsive
rules — `overflow-x: clip`, 60rem/40rem breakpoints, 44px hit targets — but not screenshot-verified).

### 1.6 Termination + shutdown — `[x]`

*Scope (§2.5):* Closing a tab sends a close signal over the WebSocket or `DELETE /agents/{agent_id}`.
Backend sends `SIGTERM` to the process group, escalates to `SIGKILL` after a timeout, and removes
the registry entry. On backend shutdown, iterate the registry and terminate every child.

*Done when:* after closing a tab, `ps aux | grep claude` shows no orphan for that agent; same after
stopping the backend.

### 1.7 Verification + dev docs — `[ ]`

*Scope (§2.9):* Walk the six manual checks — spawn renders, resize reflows, reload reattaches,
close leaves no orphan, out-of-root directory rejected, ticketless WebSocket rejected. Write the
README dev notes, including that `uvicorn --reload` restarts the backend on every source change
and therefore kills all running agent sessions — expected in dev.

*Done when:* all six checks pass on a fresh run and the README documents the reload caveat and the
real dev commands. Update the Commands section of `CLAUDE.md` at this point.

### Out of scope for Phase 1 (§2.8)

Real multi-provider routing / LiteLLM implementation · dashboard, Kanban, web chat, git management,
asset management, skills system, notifications, Grafana · multi-user support · validating model
aliases against a real provider list · surviving a backend process restart.

---

## Phases 2–9 — not yet specced

Each phase below has a purpose and a dependency position, nothing more. Scope, architecture, and
work items get filled in *after* that phase goes through `superpowers:brainstorming` with the user
and the result is written back into this file. Don't infer scope from the one-liners here.

### Phase 2 — AI Infra Layer (LiteLLM) — `[ ]`

A proxy exposing multiple providers (Claude, DeepSeek, OpenRouter, and others) behind model aliases.
Phase 1 already spawns agents against the env-var contract this proxy will satisfy, so Phase 2
replaces a stub rather than changing Phase 1's interface.

### Phase 3 — Project/agent templating — `[ ]`

Scaffolding for creating new agent teams and projects from a template. Depends on Phase 1, which
establishes what an agent session actually is.

### Phase 4 — Dashboard + Kanban board — `[ ]`

Web UI for visibility into agent work and task tracking. Assumes agents exist and are observable —
after Phases 1–3.

### Phase 5 — Web chat — `[ ]`

Chat-style interface to the agent team, distinct from the raw terminal. Shares the session backend
established in Phase 1.

### Phase 6 — Git management — `[ ]`

How agents interact with repos: branches, commits, PRs. Depends on agents running with real working
directories (Phase 1).

### Phase 7 — Asset management — `[ ]`

Storage and tracking of files agents produce.

### Phase 8 — Skills system — `[ ]`

Reusable capabilities agents can invoke.

### Phase 9 — Notifications & monitoring — `[ ]`

Discord/Telegram notifications and a centralized Grafana dashboard. Last because it observes
everything the earlier phases produce.
