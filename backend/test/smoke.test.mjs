import assert from "node:assert/strict";
import test from "node:test";

const apiUrl = process.env.SMOKE_API_URL ?? "http://localhost:3000";
const frontendUrl = process.env.SMOKE_FRONTEND_URL ?? "http://localhost:5173";

async function get(baseUrl, path) {
  const url = new URL(path, baseUrl);

  try {
    return await fetch(url, { signal: AbortSignal.timeout(30_000) });
  } catch (error) {
    throw new Error(
      `Could not reach ${url}. Start both dev servers before running npm test.`,
      { cause: error },
    );
  }
}

test("Express health endpoint responds", async () => {
  const response = await get(apiUrl, "/health");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
});

test("Unknown routes return a stable JSON 404", async () => {
  const response = await get(apiUrl, "/api/not-real");
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    error: {
      code: "NOT_FOUND",
      message: "No route for GET /api/not-real",
    },
  });
});

test("Malformed JSON returns a client error without echoing the body", async () => {
  const response = await fetch(new URL("/health", apiUrl), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"broken":',
    signal: AbortSignal.timeout(30_000),
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: {
      code: "INVALID_JSON",
      message: "Invalid JSON body",
    },
  });
});

test("Neon PostgreSQL connection responds through Prisma", async () => {
  const response = await get(apiUrl, "/api/db-health");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "database-ok" });
});

test("Swagger UI is available", async () => {
  const response = await get(apiUrl, "/api/docs/");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /text\/html/);
  assert.match(await response.text(), /swagger-ui/);
});

test("Vite serves the frontend and proxies the database check", async () => {
  const page = await get(frontendUrl, "/");
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<div id="root"><\/div>/);

  const proxiedCheck = await get(frontendUrl, "/api/db-health");
  assert.equal(proxiedCheck.status, 200);
  assert.deepEqual(await proxiedCheck.json(), { status: "database-ok" });
});
