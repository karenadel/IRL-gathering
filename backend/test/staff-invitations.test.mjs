import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";
import "dotenv/config";

const identity = (url) => {
  const parsed = new URL(url);
  return `${parsed.hostname.replace(/-pooler(?=\.)/, "").toLowerCase()}:${parsed.port}${parsed.pathname}:${parsed.searchParams.get("schema") ?? "public"}`;
};
if (process.env.TEST_DATABASE_ISOLATED !== "yes" || !process.env.TEST_DATABASE_URL ||
  !process.env.DATABASE_URL || identity(process.env.TEST_DATABASE_URL) === identity(process.env.DATABASE_URL)) {
  throw new Error("Staff invitation test requires a distinct, explicitly isolated test database");
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_MAIL_TRANSPORT = "memory";

const { app } = await import("../dist/src/app.js");
const { prisma } = await import("../dist/src/config/prisma.js");
const { openApiDocument } = await import("../dist/src/openapi.js");

test("staff invitations issue, revoke, decline and atomically accept a safe role switch", async () => {
  for (const path of ["/api/admin/staff-invitations", "/api/admin/staff-invitations/{invitationId}",
    "/api/staff-invitations/mine", "/api/staff-invitations/{invitationId}/accept",
    "/api/staff-invitations/{invitationId}/decline"]) {
    assert.ok(openApiDocument.paths[path], `missing Swagger path ${path}`);
  }
  const suffix = `${Date.now()}-${process.pid}`;
  const password = "Test-only passphrase!42";
  const hash = await bcrypt.hash(password, 4);
  const userIds = [];
  let interestId, outingId, server, base;

  async function account(role, label) {
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({ data: {
        email: `invite.${label}.${suffix}@eng-st.cu.edu.eg`, fullName: `Invite ${label}`,
        role, passwordHash: hash, gender: "female", contact: "+201000000095",
        emailVerifiedAt: new Date(),
      } });
      if (role === "student") await tx.student.create({ data: { userId: created.userId, academicYear: 2 } });
      if (role === "administrator") await tx.administrator.create({ data: { userId: created.userId } });
      return created;
    });
    userIds.push(user.userId);
    return user;
  }

  try {
    const admin = await account("administrator", "admin");
    const fresh = await account("student", "fresh");
    const history = await account("student", "history");
    const declining = await account("student", "declining");
    const outsider = await account("student", "outsider");
    const venue = await prisma.venue.findFirst({ select: { venueId: true } });
    assert.ok(venue, "isolated DB needs a seeded venue");
    interestId = (await prisma.interest.create({ data: {
      interestName: `Invite ${suffix}`, createdByStudentId: history.userId, isCustom: true,
    } })).interestId;
    outingId = (await prisma.outing.create({ data: {
      hostStudentId: history.userId, venueId: venue.venueId, interestId,
      title: `History ${suffix}`, description: "Role history", startAt: new Date(Date.now() - 7200_000),
      endAt: new Date(Date.now() - 3600_000), capacity: 4, status: "completed",
    } })).outingId;

    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${server.address().port}`;
    async function login(user) {
      const result = await fetch(`${base}/api/auth/login`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, password }),
      });
      assert.equal(result.status, 200);
      return result.headers.get("set-cookie").split(";")[0];
    }
    const [adminCookie, freshCookie, historyCookie, decliningCookie, outsiderCookie] =
      await Promise.all([admin, fresh, history, declining, outsider].map(login));
    const send = (cookie, path, method = "GET", body) =>
      fetch(`${base}${path}`, {
        method, headers: { Cookie: cookie, Origin: base, ...(body ? { "Content-Type": "application/json" } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    const issue = (userId, proposedRole) =>
      send(adminCookie, "/api/admin/staff-invitations", "POST", { userId, proposedRole });

    assert.equal((await send(freshCookie, "/api/admin/staff-invitations")).status, 403);
    assert.equal((await send(adminCookie, "/api/admin/staff-invitations", "POST", {
      userId: fresh.userId, proposedRole: "student",
    })).status, 400);
    assert.equal((await issue(admin.userId, "moderator")).status, 409,
      "an existing administrator cannot be invited through this route");
    assert.equal((await issue(999999999, "moderator")).status, 404);

    const freshInviteResponse = await issue(fresh.userId, "moderator");
    assert.equal(freshInviteResponse.status, 201);
    const freshInvite = await freshInviteResponse.json();
    assert.equal(freshInvite.status, "pending");
    assert.equal((await prisma.user.findUnique({ where: { userId: fresh.userId } })).role, "student",
      "issuing an invitation must not change the role");
    assert.equal((await issue(fresh.userId, "moderator")).status, 409);
    assert.equal((await issue(fresh.userId, "administrator")).status, 409);

    const mine = await (await send(freshCookie, "/api/staff-invitations/mine")).json();
    assert.deepEqual(mine.invitations.map((invitation) => invitation.id), [freshInvite.id]);
    assert.equal((await send(outsiderCookie, "/api/staff-invitations/mine")).status, 200);
    assert.equal((await send(outsiderCookie, `/api/staff-invitations/${freshInvite.id}/accept`, "POST")).status, 404);
    assert.equal((await send(outsiderCookie, `/api/staff-invitations/${freshInvite.id}/decline`, "POST")).status, 404);

    const accepted = await send(freshCookie, `/api/staff-invitations/${freshInvite.id}/accept`, "POST");
    assert.equal(accepted.status, 200);
    const acceptedBody = await accepted.json();
    assert.equal(acceptedBody.role, "moderator");
    assert.equal(acceptedBody.revokedSessions >= 1, true);
    assert.equal((await send(freshCookie, "/api/staff-invitations/mine")).status, 401,
      "acceptance revokes the old session");
    const switched = await prisma.user.findUnique({
      where: { userId: fresh.userId },
      include: { moderator: true, student: true, administrator: true },
    });
    assert.equal(switched.role, "moderator");
    assert.equal(switched.student, null);
    assert.equal(switched.moderator.approvalStatus, "approved");
    assert.equal(switched.moderator.decidedByAdminId, admin.userId);
    assert.equal(switched.administrator, null);

    const freshLogin = await login(fresh);
    const me = await (await send(freshLogin, "/api/auth/me")).json();
    assert.equal(me.user.role, "moderator");
    assert.equal((await send(freshLogin, `/api/staff-invitations/${freshInvite.id}/accept`, "POST")).status, 409);

    // An account with historical activity cannot silently discard its subtype.
    const historyInvite = await (await issue(history.userId, "moderator")).json();
    assert.equal((await send(historyCookie, `/api/staff-invitations/${historyInvite.id}/accept`, "POST")).status, 409);
    const stillStudent = await prisma.user.findUnique({ where: { userId: history.userId }, include: { student: true } });
    assert.equal(stillStudent.role, "student");
    assert.ok(stillStudent.student, "failed acceptance leaves the original subtype intact");
    const pendingAfterFailure = await prisma.staffInvitation.findUnique({ where: { invitationId: Number(historyInvite.id) } });
    assert.equal(pendingAfterFailure.status, "pending", "failed acceptance rolls back the claim");
    assert.equal((await send(adminCookie, `/api/admin/staff-invitations/${historyInvite.id}`, "DELETE")).status, 200);
    assert.equal((await send(historyCookie, `/api/staff-invitations/${historyInvite.id}/accept`, "POST")).status, 409);
    assert.equal((await prisma.user.findUnique({ where: { userId: history.userId } })).role, "student");

    const declineInvite = await (await issue(declining.userId, "administrator")).json();
    assert.equal((await send(decliningCookie, `/api/staff-invitations/${declineInvite.id}/decline`, "POST")).status, 200);
    assert.equal((await prisma.user.findUnique({ where: { userId: declining.userId } })).role, "student");
    assert.equal((await send(decliningCookie, `/api/staff-invitations/${declineInvite.id}/decline`, "POST")).status, 409);

    const adminList = await (await send(adminCookie, "/api/admin/staff-invitations?status=all")).json();
    assert.equal(adminList.invitations.find((row) => row.id === freshInvite.id).status, "accepted");
    assert.equal(adminList.invitations.find((row) => row.id === declineInvite.id).status, "declined");
    assert.equal(adminList.invitations.some((row) => row.invitedUser.email === fresh.email), true);
    assert.equal((await send(adminCookie, "/api/admin/staff-invitations?status=bad")).status, 400);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (userIds.length) {
      await prisma.staffInvitation.deleteMany({
        where: { OR: [{ invitedUserId: { in: userIds } }, { invitedByAdminId: { in: userIds } }] },
      });
      if (outingId) {
        await prisma.participation.deleteMany({ where: { outingId } });
        await prisma.outing.delete({ where: { outingId } });
      }
      if (interestId) await prisma.interest.delete({ where: { interestId } });
      await prisma.$transaction(async (tx) => {
        await tx.session.deleteMany({ where: { userId: { in: userIds } } });
        await tx.student.deleteMany({ where: { userId: { in: userIds } } });
        await tx.moderator.deleteMany({ where: { userId: { in: userIds } } });
        await tx.administrator.deleteMany({ where: { userId: { in: userIds } } });
        await tx.user.deleteMany({ where: { userId: { in: userIds } } });
      });
    }
    await prisma.$disconnect();
  }
});
