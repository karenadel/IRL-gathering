import assert from "node:assert/strict";
import { after, test } from "node:test";
import worker from "../worker.js";

const originalFetch = globalThis.fetch;
after(() => {
  globalThis.fetch = originalFetch;
});

const site = "https://irlg.example.workers.dev";
const assets = {
  fetch: async () => new Response("website"),
};

test("non-API paths use static assets", async () => {
  const response = await worker.fetch(new Request(`${site}/student/outings`), {
    ASSETS: assets,
  });
  assert.equal(await response.text(), "website");
});

test("API fails closed without a configured backend", async () => {
  const response = await worker.fetch(new Request(`${site}/api/auth/me`), {
    ASSETS: assets,
  });
  assert.equal(response.status, 503);
});

test("API forwards method, path, query, origin, cookies and set-cookie", async () => {
  let forwarded;
  globalThis.fetch = async (request, options) => {
    forwarded = { request, options };
    return new Response("ok", {
      headers: { "Set-Cookie": "irlg_session=token; HttpOnly; Secure; SameSite=Lax; Path=/" },
    });
  };
  const response = await worker.fetch(
    new Request(`${site}/api/auth/login?next=%2Fstudent`, {
      method: "POST",
      headers: { Origin: site, Cookie: "irlg_session=old" },
      body: "{}",
    }),
    { ASSETS: assets, RENDER_API_ORIGIN: "https://irlg-api.onrender.com" },
  );
  assert.equal(forwarded.request.url, "https://irlg-api.onrender.com/api/auth/login?next=%2Fstudent");
  assert.equal(forwarded.request.method, "POST");
  assert.equal(forwarded.request.headers.get("Origin"), site);
  assert.equal(forwarded.request.headers.get("Cookie"), "irlg_session=old");
  assert.equal(forwarded.options.redirect, "manual");
  assert.match(response.headers.get("Set-Cookie"), /irlg_session=token/);
});

test("API rejects non-HTTPS or path-bearing origins", async () => {
  for (const origin of ["http://irlg-api.onrender.com", "https://irlg-api.onrender.com/api"]) {
    const response = await worker.fetch(new Request(`${site}/api/db-health`), {
      ASSETS: assets,
      RENDER_API_ORIGIN: origin,
    });
    assert.equal(response.status, 503);
  }
});
