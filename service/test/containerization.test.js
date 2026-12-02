process.env.TASKIFY_DB = ":memory:";

const { test, describe, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { createApp } = require("../src/app");
const db = require("../src/db");

const WEB_ROOT = path.resolve(__dirname, "../../clients/web-app");

async function listen(app) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { server, base };
}

async function raw(base, method, urlPath, { headers = {}, body } = {}) {
  const res = await fetch(base + urlPath, {
    method,
    headers,
    body: body !== undefined ? body : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* non-JSON (HTML/static) */
  }
  return { status: res.status, headers: res.headers, text, body: json };
}

describe("static web hosting", () => {
  let server;
  let base;

  before(async () => {
    const app = createApp({ webRoot: WEB_ROOT });
    ({ server, base } = await listen(app));
  });
  after(() => server.close());
  beforeEach(() => db.importData({ todos: [] }));

  test("GET / serves index.html and /api/v1/tasks still works", async () => {
    const page = await raw(base, "GET", "/");
    assert.equal(page.status, 200);
    assert.match(page.text, /Interval Taskify/i);
    assert.match(page.headers.get("content-type") || "", /html/);

    const api = await raw(base, "GET", "/api/v1/tasks");
    assert.equal(api.status, 200);
    assert.ok(Array.isArray(api.body.tasks));
  });
});

describe("CORS via TASKIFY_CORS_ORIGINS", () => {
  test("unset/empty stays open", async () => {
    const app = createApp({ corsOrigins: "", webRoot: WEB_ROOT });
    const { server, base } = await listen(app);
    try {
      const r = await raw(base, "GET", "/api/v1/tasks", {
        headers: { Origin: "http://foreign.example" },
      });
      assert.equal(r.status, 200);
      // cors() default / * both allow any origin (header is "*" or reflected).
      const acao = r.headers.get("access-control-allow-origin");
      assert.ok(acao === "*" || acao === "http://foreign.example", `unexpected ACAO: ${acao}`);
    } finally {
      server.close();
    }
  });

  test("* stays open", async () => {
    const app = createApp({ corsOrigins: "*", webRoot: WEB_ROOT });
    const { server, base } = await listen(app);
    try {
      const r = await raw(base, "GET", "/api/v1/tasks", {
        headers: { Origin: "http://foreign.example" },
      });
      assert.equal(r.status, 200);
      const acao = r.headers.get("access-control-allow-origin");
      assert.ok(acao === "*" || acao === "http://foreign.example", `unexpected ACAO: ${acao}`);
    } finally {
      server.close();
    }
  });

  test("listed origin allowed; foreign origin rejected", async () => {
    const app = createApp({
      corsOrigins: "http://allowed.example, http://also.example",
      webRoot: WEB_ROOT,
    });
    const { server, base } = await listen(app);
    try {
      const ok = await raw(base, "GET", "/api/v1/tasks", {
        headers: { Origin: "http://allowed.example" },
      });
      assert.equal(ok.status, 200);
      assert.equal(ok.headers.get("access-control-allow-origin"), "http://allowed.example");

      const no = await raw(base, "GET", "/api/v1/tasks", {
        headers: { Origin: "http://foreign.example" },
      });
      assert.equal(no.status, 200);
      assert.equal(no.headers.get("access-control-allow-origin"), null);
    } finally {
      server.close();
    }
  });
});

describe("optional TASKIFY_API_TOKEN bearer auth", () => {
  test("token unset: API open", async () => {
    const app = createApp({ apiToken: "", webRoot: WEB_ROOT });
    const { server, base } = await listen(app);
    try {
      const r = await raw(base, "GET", "/api/v1/tasks");
      assert.equal(r.status, 200);
    } finally {
      server.close();
    }
  });

  test("token on: 401 without/wrong header; 200 with bearer; health and static stay open", async () => {
    const token = "test-token-value";
    const app = createApp({ apiToken: token, webRoot: WEB_ROOT });
    const { server, base } = await listen(app);
    try {
      const missing = await raw(base, "GET", "/api/v1/tasks");
      assert.equal(missing.status, 401);

      const wrong = await raw(base, "GET", "/api/v1/tasks", {
        headers: { Authorization: "Bearer wrong-token" },
      });
      assert.equal(wrong.status, 401);

      const ok = await raw(base, "GET", "/api/v1/tasks", {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(ok.status, 200);
      assert.ok(Array.isArray(ok.body.tasks));

      const health = await raw(base, "GET", "/health");
      assert.equal(health.status, 200);
      assert.equal(health.body.status, "ok");

      const page = await raw(base, "GET", "/");
      assert.equal(page.status, 200);
      assert.match(page.text, /Interval Taskify/i);
    } finally {
      server.close();
    }
  });
});
