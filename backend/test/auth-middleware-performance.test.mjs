import assert from "node:assert/strict";
import test from "node:test";
import "dotenv/config";

const { requireAuth, requireRole, requireVerifiedEmail } = await import(
  "../dist/src/features/auth/middleware.js"
);
const { prisma } = await import("../dist/src/config/prisma.js");
const { env } = await import("../dist/src/config/env.js");

async function guard(request) {
  return new Promise((resolve) => {
    requireAuth(request, {}, (error) => resolve(error ?? null));
  });
}

test("overlapping route guards authenticate once per request, never across requests", async () => {
  const original = prisma.session.findUnique;
  let calls = 0;
  let revoked = false;
  prisma.session.findUnique = async () => {
    calls++;
    return revoked ? null : {
      sessionId: 1,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      user: {
        userId: 1,
        role: "student",
        accountState: "active",
        deletedAt: null,
        emailVerifiedAt: new Date(),
        receivedStaffInvitations: [],
      },
    };
  };
  try {
    const request = { headers: { cookie: `${env.session.cookieName}=test-token` } };
    assert.equal(await guard(request), null);
    assert.equal(await guard(request), null);
    assert.equal(calls, 1);
    assert.equal(await new Promise(resolve => requireRole("student")(request, {}, resolve)), undefined);
    assert.equal(await new Promise(resolve => requireVerifiedEmail(request, {}, resolve)), undefined);
    assert.equal(await new Promise(resolve => requireRole("administrator")(request, {}, resolve)).then(error => error?.status), 403);

    revoked = true;
    const nextRequest = { headers: request.headers };
    assert.equal((await guard(nextRequest))?.status, 401);
    assert.equal(calls, 2);
  } finally {
    prisma.session.findUnique = original;
    await prisma.$disconnect();
  }
});
