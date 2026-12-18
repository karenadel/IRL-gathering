import assert from "node:assert/strict";
import test from "node:test";
process.env.DATABASE_URL ??= "postgresql://unused@127.0.0.1:1/unused";
process.env.AUTH_MAIL_TRANSPORT = "memory";
const { requireAuth } = await import("../dist/src/features/auth/middleware.js");
const { prisma } = await import("../dist/src/config/prisma.js");
const { env } = await import("../dist/src/config/env.js");
const fresh = () => ({ sessionId: 1, revokedAt: null, expiresAt: new Date(Date.now() + 60_000), user: { deletedAt: null, accountState: "active" } });

test("Joined identity loading still rejects missing, expired, revoked and deleted sessions", async () => {
  const original = prisma.session.findUnique;
  try {
    for (const row of [null, { ...fresh(), expiresAt: new Date(0) }, { ...fresh(), revokedAt: new Date() }, { ...fresh(), user: { deletedAt: new Date(), accountState: "active" } }]) {
      prisma.session.findUnique = async args => { assert.equal(args.relationLoadStrategy, "join"); return row; };
      let error;
      const request = { headers: { cookie: `${env.session.cookieName}=test-token` } };
      await requireAuth(request, {}, value => { error = value; });
      assert.equal(error?.status, 401); assert.equal(request.auth, undefined);
    }
  } finally { prisma.session.findUnique = original; }
});
test("Every request rechecks account state rather than caching an authenticated identity", async () => {
  const original = prisma.session.findUnique;
  let row = fresh(), calls = 0;
  try {
    prisma.session.findUnique = async () => { calls++; return row; };
    const request = () => ({ headers: { cookie: `${env.session.cookieName}=test-token` } });
    const active = request(); let error;
    await requireAuth(active, {}, value => { error = value; });
    assert.equal(error, undefined); assert.equal(active.auth.sessionId, 1);
    row = { ...fresh(), user: { deletedAt: null, accountState: "suspended" } };
    const suspended = request();
    await requireAuth(suspended, {}, value => { error = value; });
    assert.equal(error?.status, 403); assert.equal(suspended.auth, undefined); assert.equal(calls, 2);
  } finally { prisma.session.findUnique = original; }
});
test("Requests without a session cookie do not query the database", async () => {
  const original = prisma.session.findUnique;
  try {
    prisma.session.findUnique = async () => { throw new Error("Unexpected database read"); };
    let error;
    await requireAuth({ headers: {} }, {}, value => { error = value; });
    assert.equal(error?.status, 401);
  } finally { prisma.session.findUnique = original; }
});
