import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";
import "dotenv/config";

const identity = (url) => {
  const u = new URL(url);
  return `${u.hostname.replace(/-pooler(?=\.)/, "").toLowerCase()}:${u.port}${u.pathname}:${u.searchParams.get("schema") ?? "public"}`;
};
if (process.env.TEST_DATABASE_ISOLATED !== "yes" || !process.env.TEST_DATABASE_URL ||
  !process.env.DATABASE_URL || identity(process.env.TEST_DATABASE_URL) === identity(process.env.DATABASE_URL)) {
  throw new Error("Account state test requires a distinct isolated test database");
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_MAIL_TRANSPORT = "memory";
const { app } = await import("../dist/src/app.js");
const { prisma } = await import("../dist/src/config/prisma.js");
const { openApiDocument } = await import("../dist/src/openapi.js");

test("reversible account state ends sessions without deleting history or bypassing sanctions", async () => {
  const suffix = `${Date.now()}-${process.pid}`;
  const ids = [];
  const password = "Test-only passphrase!42";
  let server;
  try {
    const hash = await bcrypt.hash(password, 4);
    const make = async (role) => {
      const user = await prisma.$transaction(async (tx) => {
        const created = await tx.user.create({ data: {
          email: `state.${role}.${suffix}@eng-st.cu.edu.eg`, fullName: `State ${role}`,
          passwordHash: hash, role, contact: "+201000000099", gender: "female", emailVerifiedAt: new Date(),
        } });
        if (role === "administrator") await tx.administrator.create({ data: { userId: created.userId } });
        else if (role === "moderator") await tx.moderator.create({ data: {
          userId: created.userId, approvalStatus: "approved",
          decidedAt: new Date(), decidedByAdminId: ids[0],
        } });
        else await tx.student.create({ data: { userId: created.userId, academicYear: 2 } });
        return created;
      });
      ids.push(user.userId);
      return user;
    };
    const admin = await make("administrator");
    const student = await make("student");
    const moderator = await make("moderator");
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    const login = async (user) => {
      const r = await fetch(`${base}/api/auth/login`, { method: "POST",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: user.email, password }) });
      assert.equal(r.status, 200);
      return r.headers.get("set-cookie").split(";")[0];
    };
    const adminCookie = await login(admin);
    const studentCookie = await login(student);
    const moderatorCookie = await login(moderator);
    const call = (cookie, id, action) => fetch(`${base}/api/admin/accounts/${id}/${action}`, {
      method: "POST", headers: { Cookie: cookie, Origin: base, "Content-Type": "application/json" },
      body: JSON.stringify(action === "deactivate" ? { reason: "Manual pause for testing" } : {}),
    });
    for (const action of ["activate", "deactivate"]) {
      assert.ok(openApiDocument.paths[`/api/admin/accounts/{userId}/${action}`]);
    }
    assert.equal(openApiDocument.paths["/api/admin/staff/{userId}"], undefined);
    const edit = (cookie, id, body) => fetch(`${base}/api/admin/staff/${id}`, {
      method: "PATCH", headers: { Cookie: cookie, Origin: base, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    assert.equal((await edit(adminCookie, moderator.userId, { fullName: "Wrong owner" })).status, 404);
    assert.equal((await prisma.user.findUnique({ where: { userId: moderator.userId } })).email, moderator.email);
    assert.equal((await fetch(`${base}/api/admin/accounts/${student.userId}/deactivate`, {
      method: "POST", headers: { Cookie: adminCookie, Origin: base, "Content-Type": "application/json" },
      body: JSON.stringify({}),
    })).status, 400);
    assert.equal((await call(studentCookie, student.userId, "deactivate")).status, 403);
    assert.equal((await call(adminCookie, admin.userId, "deactivate")).status, 403);
    assert.equal((await call(adminCookie, student.userId, "activate")).status, 409);
    const staffInvite = await prisma.staffInvitation.create({ data: {
      invitedUserId: student.userId, invitedByAdminId: admin.userId,
      previousRole: "student", proposedRole: "moderator",
    } });
    assert.equal((await call(adminCookie, student.userId, "deactivate")).status, 200);
    assert.equal((await prisma.user.findUnique({ where: { userId: student.userId } })).deactivationReason,
      "Manual pause for testing");
    assert.equal((await prisma.staffInvitation.findUnique({ where: { invitationId: staffInvite.invitationId } })).status,
      "revoked");
    assert.equal((await fetch(`${base}/api/auth/me`, { headers: { Cookie: studentCookie } })).status, 401);
    assert.equal((await prisma.user.findUnique({ where: { userId: student.userId } })).deletedAt, null);
    assert.equal((await call(adminCookie, student.userId, "deactivate")).status, 409);
    assert.equal((await call(adminCookie, student.userId, "activate")).status, 200);
    const newCookie = await login(student);
    const sanction = await prisma.accountSanction.create({ data: {
      receivedByUserId: student.userId, issuedByUserId: admin.userId,
      sanctionType: "suspension", reason: "Test only",
    } });
    assert.equal((await call(adminCookie, student.userId, "deactivate")).status, 200);
    assert.equal((await call(adminCookie, student.userId, "activate")).status, 409);
    const revoke = await fetch(`${base}/api/moderation/account-sanctions/${sanction.sanctionId}/revoke`, {
      method: "POST", headers: { Cookie: adminCookie, Origin: base },
    });
    assert.equal(revoke.status, 200);
    assert.equal((await prisma.user.findUnique({ where: { userId: student.userId } })).accountState, "deactivated",
      "revoking a sanction cannot reactivate a manually deactivated account");
    assert.equal((await call(adminCookie, student.userId, "activate")).status, 200);
    assert.equal((await fetch(`${base}/api/auth/me`, { headers: { Cookie: newCookie } })).status, 401);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (ids.length) {
      await prisma.staffInvitation.deleteMany({ where: { invitedUserId: { in: ids } } });
      await prisma.accountSanction.deleteMany({ where: { receivedByUserId: { in: ids } } });
      await prisma.session.deleteMany({ where: { userId: { in: ids } } });
      await prisma.$transaction(async (tx) => {
        await tx.student.deleteMany({ where: { userId: { in: ids } } });
        await tx.moderator.deleteMany({ where: { userId: { in: ids } } });
        await tx.administrator.deleteMany({ where: { userId: { in: ids } } });
        await tx.user.deleteMany({ where: { userId: { in: ids } } });
      });
    }
    await prisma.$disconnect();
  }
});
