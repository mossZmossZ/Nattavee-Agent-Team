# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project state

Pre-implementation. The repo currently contains only `LICENSE`, `spec.md`, and `task.md` — no code has been written yet. `spec.md` is the source of truth for what's being built:

- Section 1 is the platform roadmap (9 sub-projects — orchestration engine, dashboard, notifications, etc.), most not yet started.
- Section 2 is the fully-specced v1 build target: **CLI + Remote Terminal**, a browser-based terminal (React/Vite frontend, FastAPI backend) that spawns and manages `claude` CLI sessions in server-side PTYs.

`task.md` tracks the same 9 sub-projects as phases, with per-item scope and "done when" criteria. Phase 1 is broken down in full; phases 2–9 are one-liners until they're brainstormed.

Read `spec.md` section 2 before writing any code — it defines the exact architecture, env-var contract, auth flow, and session lifecycle rules (reload reattaches, explicit tab-close kills). Don't re-derive these from scratch or improvise around them.

## Commands

Both scaffolds exist now (`frontend/`, `backend/`).

- Frontend dev server: `cd frontend && npm run dev` — `http://localhost:5173` (port is load-bearing: the backend's session cookie is `SameSite=Lax`, so the frontend must talk to the backend via `http://localhost:8000`, not `127.0.0.1:8000` — see `frontend/src/lib/api.ts`)
- Frontend type-check + build: `cd frontend && npm run build`
- Backend dev server: `cd backend && source .venv/bin/activate && python3 -m uvicorn main:app --reload` — `http://127.0.0.1:8000` (also reachable at `http://localhost:8000`)
- No test suite yet for either side; `spec.md` §2.9 covers this as a manual six-check walkthrough, not unit-testable business logic.

## Working guidelines

These apply to all work in this repo, not just the current sub-project.

**Think before coding.** Don't assume — state assumptions explicitly, and ask if uncertain. If multiple interpretations of a request exist, surface them rather than picking one silently. If a simpler approach exists, say so and push back when warranted.

**Simplicity first.** Write the minimum code that solves the problem — nothing speculative. No abstractions for single-use code, no unrequested flexibility/configurability, no error handling for scenarios that can't happen. If a change could be a third of its size, rewrite it smaller.

**Surgical changes.** Touch only what the task requires. Don't refactor or reformat adjacent code, even code you'd personally do differently. Match existing style. If your own change orphans an import or variable, remove it; don't remove pre-existing dead code unless asked — mention it instead. Every changed line should trace back to the request that prompted it.

**Goal-driven execution.** Turn vague tasks into verifiable goals before starting ("fix the bug" → "write a failing test that reproduces it, then make it pass"). For multi-step work, state a brief plan with a verification step per item, then execute against it.

## Frontend work

This project uses the `/hallmark` skill for any frontend UI work (new pages, components, redesigns) — it's the anti-AI-slop design skill and should be invoked before building UI, not treated as optional polish afterward.

`backend/API.md` is the wire contract for the backend built in Phase 1 (1.1–1.4, 1.6) — endpoint request/response shapes, the auth/ticket flow, and the WebSocket protocol (binary frames server→client, JSON `input`/`resize` frames client→server). Read it before wiring up any frontend API calls; don't re-derive the contract from `spec.md` or the backend source.

## Spec and planning workflow

New sub-projects (see the roadmap in `spec.md` section 1) go through `superpowers:brainstorming` before implementation — classify scope, question, design, get approval — same as how `spec.md` itself was produced. Don't skip straight to code for anything beyond a trivial, already-scoped fix.

**Starting a new phase.** Phases 2–9 in `task.md` are deliberately unspecced. Before starting one:

1. Run `superpowers:brainstorming` **with the user** — don't design the phase alone or infer its scope from the roadmap one-liner.
2. Write the approved result back into that phase's section in `task.md` — overview, work items with scope and "done when" criteria, and what's out of scope — matching how Phase 1 is laid out.
3. Only then write code.

Keep `task.md` current as work lands: update status marks, and correct the file rather than the spec when they drift (`spec.md` wins).
