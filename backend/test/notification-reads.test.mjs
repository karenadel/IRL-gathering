import assert from "node:assert/strict";
import test, { before, after } from "node:test";
import { randomUUID } from "node:crypto";
import "dotenv/config";
const identity = raw => { const u = new URL(raw); return `${u.hostname.toLowerCase().replace(/-pooler(?=\.)/, "")}:${u.port || "5432"}${u.pathname}:${u.searchParams.get("schema") ?? "public"}`; };
if (!process.env.TEST_DATABASE_URL || !process.env.DATABASE_URL || process.env.TEST_DATABASE_ISOLATED !== "yes" || identity(process.env.TEST_DATABASE_URL) === identity(process.env.DATABASE_URL)) throw new Error("Use an isolated TEST_DATABASE_URL");
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_MAIL_TRANSPORT = "memory";
const { prisma } = await import("../dist/src/config/prisma.js");
const { app } = await import("../dist/src/app.js");
const { sha256Hex } = await import("../dist/src/features/auth/tokens.js");
const { env } = await import("../dist/src/config/env.js");
const tag = randomUUID(); const users = {}, cookies = {}, ids = [];
let server, base;
async function call(who, method = "GET", body) {
  const response = await fetch(`${base}/api/notifications/read-state`, { method, headers: {
    Origin: base, ...(cookies[who] ? { Cookie: cookies[who] } : {}), ...(body ? { "Content-Type": "application/json" } : {}),
  }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30_000) });
  return { status: response.status, body: await response.json() };
}
const mark = (who, notifications, userId = users[who].userId) => call(who, "PATCH", { userId: String(userId), notifications });
before(async () => {
  for (const [name, role] of [["admin", "administrator"], ["student", "student"], ["other", "student"], ["moderator", "moderator"], ["organizer", "organizer"], ["unverified", "student"]]) {
    const token = randomUUID();
    const account = await prisma.$transaction(async tx => {
      const user = await tx.user.create({ data: { fullName: `Receipt test ${name}`, email: `notification.${tag}.${name}@irlg.test`, passwordHash: "unusable-test-only-hash", role, gender: "female", contact: "+201000000098", emailVerifiedAt: name === "unverified" ? null : new Date() } });
      if (role === "student") await tx.student.create({ data: { userId: user.userId, academicYear: 2 } });
      if (role === "administrator") await tx.administrator.create({ data: { userId: user.userId } });
      if (role === "organizer") await tx.organizer.create({ data: { userId: user.userId } });
      if (role === "moderator") await tx.moderator.create({ data: { userId: user.userId, approvalStatus: "approved", decidedAt: new Date(), decidedByAdminId: users.admin.userId } });
      await tx.session.create({ data: { userId: user.userId, tokenHash: sha256Hex(token), expiresAt: new Date(Date.now() + 3_600_000) } });
      return user;
    });
    users[name] = account; ids.push(account.userId); cookies[name] = `${env.session.cookieName}=${token}`;
  }
  server = app.listen(0); await new Promise(resolve => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  try {
    if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
    await prisma.$transaction(async tx => {
      await tx.notificationRead.deleteMany({ where: { userId: { in: ids } } });
      await tx.session.deleteMany({ where: { userId: { in: ids } } });
      for (const model of [tx.moderator, tx.organizer, tx.student, tx.administrator]) await model.deleteMany({ where: { userId: { in: ids } } });
      await tx.user.deleteMany({ where: { userId: { in: ids } } });
    });
  } finally { await prisma.$disconnect(); }
});
test("all active verified roles persist their own read state; anonymous/unverified requests fail", async () => {
  assert.equal((await call(null)).status, 401);
  assert.equal((await call("unverified")).status, 403);
  for (const who of ["student", "moderator", "organizer", "admin"]) {
    const saved = await mark(who, [{ id: "invitation:fixture" }]);
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    const state = await call(who); assert.equal(state.body.userId, String(users[who].userId));
    assert.ok(Number.isFinite(state.body.read["invitation:fixture"]));
  }
});
test("expired reads survive repeated reads, fresh clients and concurrent updates", async () => {
  const first = Date.now() - 600_000;
  await Promise.all([mark("student", [{ id: "memory-comment:fixture", readAt: first }]), mark("student", [{ id: "memory-comment:fixture", readAt: Date.now() }])]);
  for (let i = 0; i < 3; i++) {
    assert.equal((await mark("student", [{ id: "memory-comment:fixture", readAt: Date.now() }])).status, 200);
    const fresh = await call("student");
    assert.equal(fresh.body.read["memory-comment:fixture"], first);
    assert.ok(fresh.body.serverNow >= fresh.body.read["memory-comment:fixture"] + 300_000);
    assert.equal(fresh.body.read["memory-comment:genuinely-new"], undefined);
  }
});
test("legacy badge aliases merge without allowing another account to overwrite read history", async () => {
  const first = Date.now() - 600_000;
  await mark("student", [{ id: "badge:999:old-award-date", readAt: first }, { id: "badge:999:new-award-date", readAt: Date.now() }]);
  const own = await call("student");
  assert.equal(own.body.read["badge:999"], first);
  assert.equal(own.body.read["badge:999:old-award-date"], undefined);
  const other = await call("other"); assert.equal(other.body.read["badge:999"], undefined);
  assert.equal((await mark("other", [{ id: "badge:999" }], users.student.userId)).status, 409);
  assert.equal((await call("student")).body.read["badge:999"], first);
});
