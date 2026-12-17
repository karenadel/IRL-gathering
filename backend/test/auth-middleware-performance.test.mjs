import assert from "node:assert/strict";
import test from "node:test";
import "dotenv/config";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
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

test("real overlapping outing and admin routers each read the session once", async () => {
  const { app } = require("../dist/src/app.js");
  const memories = require("../dist/src/features/memories/memories.service.js");
  const originalSession = prisma.session.findUnique;
  const originalMemory = memories.listMemoryNotifications;
  const originalUsers = prisma.user.findMany;
  const originalCount = prisma.user.count;
  let calls = 0;
  let role = "student";
  prisma.session.findUnique = async () => {
    calls++;
    return {
      sessionId: 1, expiresAt: new Date(Date.now() + 60_000),
      user: {
        userId: 1, accountState: "active", role, emailVerifiedAt: new Date(),
        receivedStaffInvitations: [],
      },
    };
  };
  memories.listMemoryNotifications = async () => [];
  prisma.user.findMany = async () => [];
  prisma.user.count = async () => 0;
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise(resolve => server.once("listening", resolve));
    for (const [path, expectedRole] of [
      ["/api/outings/memories/notifications", "student"],
      ["/api/admin/administrators", "administrator"],
    ]) {
      role = expectedRole;
      calls = 0;
      const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
        headers: { cookie: `${env.session.cookieName}=test-token` },
      });
      assert.equal(response.status, 200, path);
      assert.equal(calls, 1, path);
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
    prisma.session.findUnique = originalSession;
    memories.listMemoryNotifications = originalMemory;
    prisma.user.findMany = originalUsers;
    prisma.user.count = originalCount;
    await prisma.$disconnect();
  }
});
