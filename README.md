# Interval Taskify

A dynamic task manager that tracks **relative urgency** and balances tasks against your **cognitive capacity**.

Instead of traditional due dates or static priorities, tasks accumulate urgency over time according to a mathematical curve. The system surfaces what genuinely needs attention *now* while preventing you from overloading any single mental or physical domain.

The core ideas are documented in detail in [`brief.yaml`](./brief.yaml).

## Key Concepts

- **Urgency Weight (W)**: How "loud" a task is right now, based on elapsed time, significance, and a configurable curve.
- **Significance (S)**: How bad the consequences are if the task slips (Low / Medium / High / Critical).
- **Effort (E)**: How much daily capacity (Attention Units) the task consumes.
- **Domains**: Executive/Mental, Physical/Somatic, Social/Relational — each with daily load caps.
- **Curve shapes**: Tasks can be "early reward" (logarithmic, good to do ahead) or "on-time" (power curve, only urgent near the deadline).

## Architecture

Interval Taskify is split into a backend service and multiple lightweight clients:

| Component          | Location                  | Description                              |
|--------------------|---------------------------|------------------------------------------|
| Service            | `service/`                | Node.js + Express API + urgency engine   |
| Plasma Widget      | `clients/plasma-widget/`  | Native KDE Plasma 6 applet               |
| Web App            | `clients/web-app/`        | Static single-file web client            |
| CLI                | `clients/cli/`            | Command-line interface                   |

The service is the source of truth for all calculations. Clients can work online (preferred) or with cached data.

## Getting Started

### Prerequisites

- **Node.js** 22.13+ (24 or 26 also fine; the Docker image pins `node:26.13.1-alpine3.24`)
- For the Plasma widget: KDE Plasma 6 + `kpackagetool6`

### 1. Start the Backend Service

```bash
cd service
npm install
npm start
# For development with auto-reload:
# npm run dev
```

The service listens on `http://localhost:8023` by default and serves the web app from `clients/web-app` on the same origin (`http://localhost:8023/`).

You can override the port, database location, and web root:

```bash
PORT=8023 TASKIFY_DB=/path/to/tasks.db TASKIFY_WEB_ROOT=/path/to/clients/web-app npm start
```

### 2. Docker (one-container service + web)

```bash
docker build -t interval-taskify:local .
docker run --rm -p 8023:8023 \
  -v taskify-data:/data \
  -e TASKIFY_DB=/data/tasks.db \
  interval-taskify:local
```

Then open `http://127.0.0.1:8023/` (UI), `http://127.0.0.1:8023/api/v1/tasks`, and `http://127.0.0.1:8023/health`. No `env.js` is baked into the image; the web client defaults to same-origin `/api/v1`.

For a locked-down deployment, set `TASKIFY_CORS_ORIGINS` to an explicit origin list and `TASKIFY_API_TOKEN` to a secret bearer token (never commit the token value).

### 3. Plasma Widget (KDE 6)

From the project root:

```bash
./install-plasma-widget.sh
```

Then:

1. Right-click your desktop or panel → **Add Widgets...**
2. Search for "**To Do**"
3. Drag the widget onto your desktop or panel

To uninstall:

```bash
./uninstall-plasma-widget.sh
```

During development you can use `./dev-reload.sh` to quickly reinstall and restart plasmashell.

### 4. Web App

**Same-origin (default):** with the service running, open `http://localhost:8023/`. No `env.js` needed.

**Split-origin or file://:**

```bash
cd clients/web-app
cp env.example.js env.js
# Edit env.js: set API_URL (and optional API_TOKEN)
```

Open `index.html` in a browser.

> **Tip**: Some features (clipboard export) work better when served over `http://` rather than opened as a `file://`.

### 5. CLI

```bash
cd clients/cli
npm install -g .
```

Or for local development:

```bash
npm link
```

Usage examples:

```bash
taskify ls
taskify add "Call mom" -i 7 -s 2.5
taskify done 42
taskify summary
taskify top 5
```

Set a custom service URL and optional bearer token if needed:

```bash
export TASKIFY_URL=http://localhost:8023/api/v1
export TASKIFY_API_TOKEN=your-secret   # only if the service has the token set
```

## Configuration & Environment

| Variable               | Default                              | Used by     |
|------------------------|--------------------------------------|-------------|
| `PORT`                 | 8023                                 | Service     |
| `TASKIFY_DB`           | `service/data/tasks.db` (image: `/data/tasks.db`) | Service |
| `TASKIFY_WEB_ROOT`     | repo `clients/web-app`               | Service     |
| `TASKIFY_CORS_ORIGINS` | unset = open CORS; `*` = open; comma-list = restrict | Service |
| `TASKIFY_API_TOKEN`    | unset = no auth; when set, Bearer on `/api/v1/*` | Service, CLI, web (`env.js`) |
| `TASKIFY_URL`          | `http://localhost:8023/api/v1`       | CLI         |
| `API_URL` / `API_TOKEN`| optional in gitignored `env.js`; client falls back to `/api/v1` | Web App |

`GET /health` and static web files stay unauthenticated even when `TASKIFY_API_TOKEN` is set.

## Local Development & Testing

Local work always uses a disposable scratch SQLite database under `.dev-data/` so it never touches production data or `service/data/tasks.db*`.

### 1. Branch from `main`

```bash
git checkout main && git pull
git checkout -b feat/your-change
```

### 2. Seed the scratch database

```bash
# Empty DB — schema is created on first start
./scripts/dev-seed-db.sh --fresh

# Or copy from a backup (never from a live production path by accident)
./scripts/dev-seed-db.sh --from /path/to/backup.db
```

### 3. Fast iteration (watch mode)

```bash
cd service
npm run dev:local   # http://127.0.0.1:8024  (UI + /api/v1, same origin)
npm test            # unit tests
```

`dev:local` sets `PORT=8024`, `HOST=127.0.0.1`, `TASKIFY_DB=../.dev-data/tasks.db`, and `TASKIFY_WEB_ROOT=../clients/web-app`.

For the Plasma widget, use `./dev-reload.sh` after making UI changes.

### 4. Pre-release container check

Builds the production `Dockerfile` with hardening suitable for a local smoke test (loopback bind, read-only root, scratch volume):

```bash
docker compose -f compose.dev.yaml up --build -d
curl -fsS http://127.0.0.1:8025/health
docker compose -f compose.dev.yaml down
```

The urgency math lives in `service/src/engine.js`. All clients fall back to the same logic when offline.

## Design & Philosophy

The full specification (including the exact weight formulas, capacity model, state machine, and planned features) lives in [`brief.yaml`](./brief.yaml).

This document is the single source of truth for how urgency, load, and task lifecycle should behave.

## Contributing

Contributions are very welcome!

Please open an issue or pull request. When touching urgency calculations, try to keep the engine as the canonical implementation and update clients accordingly.

## License

MIT — see [LICENSE](LICENSE).

## Author

**monkeydzeke**

- GitHub: [@monkeydzeke](https://github.com/monkeydzeke)
- Project: [interval-taskify](https://github.com/monkeydzeke/interval-taskify)
