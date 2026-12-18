# AGENTS.md — Interval Taskify

Concise rules for Cursor / Grok Build sessions. Prefer this over inventing workflow.

## Architecture & remotes

- **App**: single-container Node 26 — `service/` (Express 4 + `node:sqlite`), static UI in `clients/web-app/`, CLI in `clients/cli/`.
- **Production**: Zion behind Caddy at `https://taskify.opheron.com` (mesh/LAN only).
- **Primary remote**: Forgejo `origin` → `whythawye/interval-taskify`.
- Spec / punchlist lives in `brief.yaml` (source of truth for urgency math and feature status).

## Git & safety guardrails

- Cut a feature branch from `main`; **never** commit directly to `main`.
- **Never** stage or commit the untracked `re` file.
- **Never** run `git clean -fdx`.
- **Never** read, modify, or delete `service/data/tasks.db*`.
- **Never** commit secrets, `.env`, or `clients/web-app/env.js`.
- Update completed work in `brief.yaml` in place; **never** create files under `docs/briefs`.
- Do **not** change the production `Dockerfile` or production runtime behavior unless the task explicitly requires it.

## Local dev & verification

Always use the gitignored scratch DB at `.dev-data/tasks.db` — never production or `service/data/`.

```bash
# Seed
./scripts/dev-seed-db.sh --fresh
# or: ./scripts/dev-seed-db.sh --from /path/to/backup.db

# Fast watch (UI + /api/v1 same origin)
cd service && npm run dev:local   # http://127.0.0.1:8024

# Unit tests (must pass before finishing any change)
cd service && npm test

# Pre-release container parity
docker compose -f compose.dev.yaml up --build -d
curl -fsS -m 5 http://127.0.0.1:8025/health
curl -fsS -m 5 -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8025/
docker compose -f compose.dev.yaml down
```

## Code & migration rules

- SQLite migrations (`user_version`) must be **idempotent and forward-only**; test against a scratch DB copy (`.dev-data/`), never live prod data.
- Engine math or sort changes must update client offline fallbacks (`taskify-logic.js` in web/Plasma) in the **same** change slice.
- Production deploys are on Zion only: pinned `interval-taskify:<short-sha>` image + a `zion-stacks` PR. **Never** deploy directly from this repo.

## Quick layout

| Path | Role |
|------|------|
| `service/src/` | API, engine, DB |
| `clients/web-app/` | Static same-origin UI |
| `clients/cli/` | CLI client |
| `compose.dev.yaml` | Local hardened pre-release container |
| `scripts/dev-seed-db.sh` | Scratch DB helper |
| `brief.yaml` | Spec + implementation punchlist |
