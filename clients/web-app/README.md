# Web App

Single-page port of the Plasma widget. No build step.

## Same-origin (recommended)

Start the service (`cd service && npm start`, or run the Docker image). Open
`http://localhost:8023/` — Express serves this directory and the client defaults
to `/api/v1`. No `env.js` is required.

## Split-origin or file://

1. Copy `env.example.js` to `env.js` and set `API_URL` (gitignored).
2. Optionally set `API_TOKEN` if the service has `TASKIFY_API_TOKEN` enabled.
3. Open `index.html` in a browser (or host the files elsewhere).

Note: Export uses the clipboard API, which may require `http://localhost` rather than `file://` in some browsers.
