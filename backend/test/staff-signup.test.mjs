import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";
import "dotenv/config";

const identity = (url) => {
  const u = new URL(url);
  return `${u.hostname.replace(/-pooler(?=\.)/, "").toLowerCase()}:${u.port}${u.pathname}:${u.searchParams.get("schema") ?? "public"}`;
};
if (process.env.TEST_DATABASE_ISOLATED !== "yes" || !process.env.TEST_DATABASE_URL ||
  !process.env.DATABASE_URL || identity(process.env.DATABASE_URL) === identity(process.env.TEST_DATABASE_URL)) {
  throw new Error("Staff signup test requires distinct isolated database");
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_MAIL_TRANSPORT = "memory";
const { app } = await import("../dist/src/app.js");
const { prisma } = await import("../dist/src/config/prisma.js");
const { outbox } = await import("../dist/src/features/auth/mailer.js");
const { openApiDocument } = await import("../dist/src/openapi.js");

test("new staff signup link, OTP and acceptance grant no early staff access", async () => {
  let server, adminId, userId, inviteId;
  const claimedIds = [];
  const suffix = `${Date.now()}-${process.pid}`;
  const email = `new.staff.${suffix}@irlg.test`;
  const password = "Test-only passphrase!42";
  try {
    const admin = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({ data: {
        email: `new.staff.admin.${suffix}@irlg.test`, passwordHash: await bcrypt.hash(password, 4),
        role: "administrator", fullName: "Staff Inviter", contact: "+201000000099",
        gender: "female", emailVerifiedAt: new Date(),
      } });
      await tx.administrator.create({ data: { userId: user.userId } });
      return user;
    });
    adminId = admin.userId;
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    const send = (path, method = "GET", cookie, body) => fetch(`${base}${path}`, {
      method, headers: { ...(cookie ? { Cookie: cookie } : {}),
        Origin: base, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const login = await send("/api/auth/login", "POST", undefined, { email: admin.email, password });
    assert.equal(login.status, 200);
    const adminCookie = login.headers.get("set-cookie").split(";")[0];
    assert.ok(openApiDocument.paths["/api/admin/staff"]?.post);
    assert.ok(openApiDocument.paths["/api/admin/staff"]?.get);
    assert.ok(openApiDocument.paths["/api/admin/staff/{invitationId}"]?.delete);
    assert.ok(openApiDocument.paths["/api/admin/staff/{invitationId}/resend"]?.post);
    assert.ok(openApiDocument.paths["/api/staff-signup/{token}"]?.post);
    assert.equal((await send("/api/admin/staff", "POST", undefined,
      { email, proposedRole: "administrator" })).status, 401);
    const issued = await send("/api/admin/staff", "POST", adminCookie, { email, proposedRole: "administrator" });
    assert.equal(issued.status, 201);
    inviteId = Number((await issued.json()).id);
    const listed = await (await send("/api/admin/staff", "GET", adminCookie)).json();
    assert.equal(listed.invitations.find((row) => row.id === String(inviteId)).email, email);
    assert.equal((await send("/api/admin/staff", "POST", adminCookie,
      { email, proposedRole: "moderator" })).status, 409);
    const revokeEmail = `revoked.staff.${suffix}@irlg.test`;
    const revokable = await send("/api/admin/staff", "POST", adminCookie,
      { email: revokeEmail, proposedRole: "moderator" });
    assert.equal(revokable.status, 201);
    const revokeId = (await revokable.json()).id;
    const revokedMail = outbox.findLast((item) => item.to === revokeEmail);
    const revokedToken = revokedMail.text.match(/staff-signup\?token=([a-f0-9]{64})/)?.[1];
    assert.equal((await send(`/api/admin/staff/${revokeId}`, "DELETE", adminCookie)).status, 200);
    assert.equal((await send(`/api/staff-signup/${revokedToken}`)).status, 404);
    const mail = outbox.findLast((item) => item.to === email);
    assert.ok(mail);
    const token = mail.text.match(/staff-signup\?token=([a-f0-9]{64})/)?.[1];
    assert.ok(token, "the secret is delivered by email, not the admin response");
    assert.equal((await send(`/api/admin/staff/${inviteId}/resend`, "POST", adminCookie)).status, 200);
    assert.equal((await send(`/api/staff-signup/${token}`)).status, 404);
    const freshToken = outbox.findLast((item) => item.to === email).text
      .match(/staff-signup\?token=([a-f0-9]{64})/)?.[1];
    assert.notEqual(freshToken, token);
    const details = await send(`/api/staff-signup/${freshToken}`);
    assert.equal((await details.json()).proposedRole, "administrator");
    const registered = await send(`/api/staff-signup/${freshToken}`, "POST", undefined, {
      fullName: "New Staff Person", contact: "+201000000098", gender: "female", password,
    });
    assert.equal(registered.status, 201);
    userId = Number((await registered.json()).user.id);
    claimedIds.push(userId);
    const recipientCookie = registered.headers.get("set-cookie").split(";")[0];
    assert.equal((await send(`/api/staff-signup/${freshToken}`, "POST", undefined, {
      fullName: "Another Person", contact: "+201000000098", gender: "female", password,
    })).status, 409);
    assert.equal((await send("/api/admin/administrators", "GET", recipientCookie)).status, 403);
    assert.equal((await send("/api/staff-invitations/mine", "GET", recipientCookie)).status, 403);
    const otpMail = outbox.findLast((item) => item.to === email && item.subject !== "IRL staff invitation");
    assert.ok(otpMail);
    const code = otpMail.text.match(/\b\d{6}\b/)?.[0];
    assert.ok(code);
    const confirmed = await send("/api/auth/email-verifications/confirm", "POST", recipientCookie, { code });
    assert.equal(confirmed.status, 200);
    assert.equal((await confirmed.json()).user.onboardingComplete, true,
      "the verification screen should lead to invitations, not organizer onboarding");
    assert.equal((await send("/api/organizations/me", "GET", recipientCookie)).status, 403,
      "the temporary role cannot access organizer features");
    const invitations = await (await send("/api/staff-invitations/mine", "GET", recipientCookie)).json();
    assert.equal(invitations.invitations.length, 1);
    assert.equal(invitations.invitations[0].proposedRole, "administrator");
    assert.equal((await send(`/api/staff-invitations/${invitations.invitations[0].id}/accept`,
      "POST", recipientCookie)).status, 200);
    assert.equal((await send("/api/auth/me", "GET", recipientCookie)).status, 401);
    const recipientLogin = await send("/api/auth/login", "POST", undefined, { email, password });
    assert.equal(recipientLogin.status, 200);
    const freshCookie = recipientLogin.headers.get("set-cookie").split(";")[0];
    assert.equal((await send("/api/admin/administrators", "GET", freshCookie)).status, 200);
    const saved = await prisma.user.findUnique({ where: { userId }, include: { organizer: true, administrator: true } });
    assert.equal(saved.role, "administrator");
    assert.equal(saved.administrator.isAbsolute, false);
    assert.ok(saved.organizer);
    const moderatorEmail = `new.mod.${suffix}@irlg.test`;
    assert.equal((await send("/api/admin/staff", "POST", adminCookie, {
      email: moderatorEmail, proposedRole: "moderator",
    })).status, 201);
    const moderatorLink = outbox.findLast((item) => item.to === moderatorEmail).text
      .match(/staff-signup\?token=([a-f0-9]{64})/)?.[1];
    const moderatorSignup = await send(`/api/staff-signup/${moderatorLink}`, "POST", undefined, {
      fullName: "New Moderator", contact: "+201000000097", gender: "female", password,
    });
    assert.equal(moderatorSignup.status, 201);
    const moderatorId = Number((await moderatorSignup.json()).user.id);
    claimedIds.push(moderatorId);
    const moderatorCookie = moderatorSignup.headers.get("set-cookie").split(";")[0];
    const moderatorCode = outbox.findLast((item) => item.to === moderatorEmail &&
      item.subject !== "IRL staff invitation").text.match(/\b\d{6}\b/)?.[0];
    assert.equal((await send("/api/auth/email-verifications/confirm", "POST", moderatorCookie,
      { code: moderatorCode })).status, 200);
    const pendingModerator = await (await send("/api/staff-invitations/mine", "GET", moderatorCookie)).json();
    assert.equal((await send(`/api/staff-invitations/${pendingModerator.invitations[0].id}/accept`,
      "POST", moderatorCookie)).status, 200);
    const moderatorRecord = await prisma.user.findUnique({
      where: { userId: moderatorId }, include: { moderator: true, organizer: true },
    });
    assert.equal(moderatorRecord.role, "moderator");
    assert.equal(moderatorRecord.moderator.approvalStatus, "approved");
    assert.ok(moderatorRecord.organizer);
    const declineEmail = `decline.staff.${suffix}@irlg.test`;
    assert.equal((await send("/api/admin/staff", "POST", adminCookie, {
      email: declineEmail, proposedRole: "moderator",
    })).status, 201);
    const declineToken = outbox.findLast((item) => item.to === declineEmail).text
      .match(/staff-signup\?token=([a-f0-9]{64})/)?.[1];
    const decliningSignup = await send(`/api/staff-signup/${declineToken}`, "POST", undefined, {
      fullName: "Declining Person", contact: "+201000000097", gender: "female", password,
    });
    assert.equal(decliningSignup.status, 201);
    claimedIds.push(Number((await decliningSignup.json()).user.id));
    const decliningCookie = decliningSignup.headers.get("set-cookie").split(";")[0];
    const declineCode = outbox.findLast((item) => item.to === declineEmail &&
      item.subject !== "IRL staff invitation").text.match(/\b\d{6}\b/)?.[0];
    assert.equal((await send("/api/auth/email-verifications/confirm", "POST", decliningCookie,
      { code: declineCode })).status, 200);
    const declineInvite = await (await send("/api/staff-invitations/mine", "GET", decliningCookie)).json();
    assert.equal((await send(`/api/staff-invitations/${declineInvite.invitations[0].id}/decline`,
      "POST", decliningCookie)).status, 200);
    const declinedIdentity = await (await send("/api/auth/me", "GET", decliningCookie)).json();
    assert.equal(declinedIdentity.user.role, "organizer");
    assert.equal(declinedIdentity.user.onboardingComplete, false,
      "declining leaves a usable ordinary account with normal organizer onboarding");
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (adminId) await prisma.staffSignupInvitation.deleteMany({ where: { invitedByAdminId: adminId } });
    if (claimedIds.length) {
      await prisma.staffInvitation.deleteMany({ where: { invitedUserId: { in: claimedIds } } });
      await prisma.emailVerification.deleteMany({ where: { userId: { in: claimedIds } } });
      await prisma.session.deleteMany({ where: { userId: { in: claimedIds } } });
      await prisma.$transaction(async (tx) => {
        await tx.administrator.deleteMany({ where: { userId: { in: claimedIds } } });
        await tx.moderator.deleteMany({ where: { userId: { in: claimedIds } } });
        await tx.organizer.deleteMany({ where: { userId: { in: claimedIds } } });
        await tx.user.deleteMany({ where: { userId: { in: claimedIds } } });
      });
    }
    if (adminId) {
      await prisma.session.deleteMany({ where: { userId: adminId } });
      await prisma.$transaction(async (tx) => {
        await tx.administrator.delete({ where: { userId: adminId } });
        await tx.user.delete({ where: { userId: adminId } });
      });
    }
    await prisma.$disconnect();
  }
});
