import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";
import "dotenv/config";

const id = (url) => {
  const parsed = new URL(url);
  return `${parsed.hostname.replace(/-pooler(?=\.)/, "").toLowerCase()}:${parsed.port}${parsed.pathname}:${parsed.searchParams.get("schema") ?? "public"}`;
};
if (
  process.env.TEST_DATABASE_ISOLATED !== "yes" ||
  !process.env.TEST_DATABASE_URL ||
  !process.env.DATABASE_URL ||
  id(process.env.TEST_DATABASE_URL) === id(process.env.DATABASE_URL)
) throw new Error("Deleted-post tests require a distinct isolated test DB");
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_MAIL_TRANSPORT = "memory";

const { app } = await import("../dist/src/app.js");
const { prisma } = await import("../dist/src/config/prisma.js");
const { openApiDocument } = await import("../dist/src/openapi.js");

test("Swagger describes deleted-owner visibility for changed student reads", () => {
  for (const path of [
    "/api/outings",
    "/api/outings/recommended",
    "/api/outings/{outingId}",
    "/api/announcements",
    "/api/announcements/{id}",
    "/api/announcements/saved",
    "/api/announcements/{id}/save",
  ]) {
    assert.match(openApiDocument.paths[path].get?.description ?? openApiDocument.paths[path].put.description, /delet/i);
  }
  assert.match(openApiDocument.paths["/api/outings/{outingId}/participation"].post.description, /delet/i);
  assert.match(openApiDocument.paths["/api/outings/{outingId}/participation"].get.description, /delet/i);
  assert.match(openApiDocument.paths["/api/outings/{outingId}/participation/requests"].get.description, /delet/i);
  assert.match(openApiDocument.paths["/api/outings/{outingId}"].get.description, /delet/i);
  assert.match(openApiDocument.paths["/api/reports"].post.description, /delet/i);
});

test("deleted hosts' outings and organizers' announcements disappear from student reads", async () => {
  const suffix = `${Date.now()}-${process.pid}`;
  const password = "Test-only passphrase!42";
  const hash = await bcrypt.hash(password, 4);
  const created = [];
  let outingId;
  let participantOutingId;
  let announcementId;
  let organizationId;
  let interestId;
  const reportIds = [];
  let server;
  try {
    const absolute = await prisma.administrator.findFirst({
      where: { isAbsolute: true },
      select: { userId: true },
    });
    assert.ok(absolute, "the isolated DB must have a designated absolute admin");
    const venue = await prisma.venue.findFirst({ select: { venueId: true } });
    assert.ok(venue, "the isolated DB needs a venue");

    async function user(role, label) {
      const value = await prisma.$transaction(async (tx) => {
        const account = await tx.user.create({
          data: {
            email: `privacy.${label}.${suffix}@${role === "student" ? "eng-st.cu.edu.eg" : "irlg.test"}`,
            fullName: `Privacy ${label}`,
            role,
            passwordHash: hash,
            contact: "+201000000093",
            gender: "female",
            emailVerifiedAt: new Date(),
          },
        });
        if (role === "student") {
          await tx.student.create({
            data: { userId: account.userId, academicYear: 2, onboardingCompletedAt: new Date() },
          });
        } else {
          await tx.organizer.create({ data: { userId: account.userId } });
        }
        return account;
      });
      created.push(value.userId);
      return value;
    }
    const host = await user("student", "host");
    const viewer = await user("student", "viewer");
    const participant = await user("student", "participant");
    const organizer = await user("organizer", "organizer");
    const interest = await prisma.interest.create({
      data: { interestName: `Privacy ${suffix}`, createdByStudentId: host.userId, isCustom: true },
    });
    interestId = interest.interestId;
    await prisma.studentInterest.create({ data: { studentId: viewer.userId, interestId } });
    const now = Date.now();
    const outing = await prisma.outing.create({
      data: {
        title: `Privacy outing ${suffix}`, description: "A future outing",
        hostStudentId: host.userId, venueId: venue.venueId, interestId,
        startAt: new Date(now + 86_400_000), endAt: new Date(now + 90_000_000), capacity: 5,
      },
    });
    outingId = outing.outingId;
    const visibleOuting = await prisma.outing.create({
      data: {
        title: `Visible outing ${suffix}`, description: "Outing with a deleted participant",
        hostStudentId: viewer.userId, venueId: venue.venueId, interestId,
        startAt: new Date(now + 86_400_000), endAt: new Date(now + 90_000_000), capacity: 5,
      },
    });
    participantOutingId = visibleOuting.outingId;
    await prisma.participation.create({
      data: {
        outingId: participantOutingId, studentId: participant.userId,
        joinStatus: "accepted", studentContactConsent: true, hostContactConsent: true,
      },
    });
    const org = await prisma.organization.create({
      data: { organizerId: organizer.userId, organizationName: `Privacy org ${suffix}`, organizationType: "club" },
    });
    organizationId = org.organizationId;
    const announcement = await prisma.announcement.create({
      data: {
        organizationId, createdByOrganizerId: organizer.userId,
        title: `Privacy announcement ${suffix}`, description: "Public until owner deletion",
        category: "events", lifecycleState: "published",
        publishStartAt: new Date(now - 60_000), publishEndAt: new Date(now + 86_400_000),
      },
    });
    announcementId = announcement.announcementId;
    await prisma.savedAnnouncement.create({
      data: { studentId: viewer.userId, announcementId },
    });
    await prisma.savedOuting.create({
      data: { studentId: viewer.userId, outingId, reminderEnabled: true },
    });

    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    const url = `http://127.0.0.1:${server.address().port}`;
    const login = await fetch(`${url}/api/auth/login`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: viewer.email, password }),
    });
    assert.equal(login.status, 200);
    const cookie = login.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookie);
    const read = async (path) => {
      const result = await fetch(`${url}${path}`, { headers: { Cookie: cookie } });
      return { status: result.status, json: await result.json() };
    };
    assert.equal((await read(`/api/outings/${outingId}`)).status, 200);
    assert.ok((await read("/api/outings/saved?scope=upcoming")).json.outings.some((item) => item.id === String(outingId)));
    await prisma.userBlock.create({
      data: { blockingUserId: host.userId, blockedUserId: viewer.userId },
    });
    assert.equal((await read(`/api/outings/${outingId}`)).status, 404);
    for (const path of ["/api/outings/saved?scope=upcoming", "/api/outings/saved?scope=reminders"]) {
      const hidden = await read(path);
      assert.ok(!hidden.json.outings.some((item) => item.id === String(outingId)));
    }
    await prisma.userBlock.delete({
      where: { blockingUserId_blockedUserId: { blockingUserId: host.userId, blockedUserId: viewer.userId } },
    });
    await prisma.outing.update({ where: { outingId }, data: { audienceGender: "male" } });
    assert.equal((await read(`/api/outings/${outingId}`)).status, 404);
    assert.ok(!(await read("/api/outings/saved?scope=upcoming")).json.outings.some((item) => item.id === String(outingId)));
    await prisma.outing.update({ where: { outingId }, data: { audienceGender: "all" } });
    assert.equal((await read(`/api/announcements/${announcementId}`)).status, 200);
    const join = () => fetch(`${url}/api/outings/${outingId}/participation`, {
      method: "POST", headers: { Cookie: cookie, Origin: url },
    });
    const beforeDeletion = await join();
    assert.equal(beforeDeletion.status, 201);
    assert.equal(await prisma.participation.count({
      where: { outingId, studentId: viewer.userId },
    }), 1);
    await prisma.participation.delete({
      where: { studentId_outingId: { studentId: viewer.userId, outingId } },
    });
    const visibleBeforeDeletion = await read(`/api/outings/${participantOutingId}`);
    assert.equal(visibleBeforeDeletion.status, 200);
    assert.equal(visibleBeforeDeletion.json.participants[0].fullName, participant.fullName);
    const requestsBeforeDeletion = await read(`/api/outings/${participantOutingId}/participation/requests`);
    assert.equal(requestsBeforeDeletion.json.requests[0].fullName, participant.fullName);
    assert.equal(requestsBeforeDeletion.json.requests[0].studentContact, participant.contact);

    const report = (body, withCookie = true) => fetch(`${url}/api/reports`, {
      method: "POST",
      headers: {
        Origin: url, "Content-Type": "application/json",
        ...(withCookie ? { Cookie: cookie } : {}),
      },
      body: JSON.stringify(body),
    });
    const reportBody = (targetType, targetId) => ({
      targetType, targetId, severity: "medium", reason: "This item needs a moderator to check it",
    });
    const procedures = await prisma.$queryRaw`SELECT prokind::text AS kind FROM pg_proc WHERE proname = 'irl_submit_report'`;
    assert.ok(procedures.some((procedure) => procedure.kind === "p"));
    assert.equal((await report(reportBody("user", host.userId), false)).status, 401);
    const organizerLogin = await fetch(`${url}/api/auth/login`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: organizer.email, password }),
    });
    assert.equal(organizerLogin.status, 200);
    const organizerCookie = organizerLogin.headers.get("set-cookie")?.split(";")[0];
    const organizerReport = await fetch(`${url}/api/reports`, {
      method: "POST",
      headers: { Origin: url, Cookie: organizerCookie, "Content-Type": "application/json" },
      body: JSON.stringify(reportBody("user", host.userId)),
    });
    assert.equal(organizerReport.status, 403);
    assert.equal((await report(reportBody("user", viewer.userId))).status, 400);
    assert.equal((await report({ ...reportBody("outing", outingId), isApproved: true })).status, 400);
    for (const [targetType, targetId] of [
      ["user", host.userId],
      ["outing", outingId],
      ["announcement", announcementId],
    ]) {
      const submitted = await report(reportBody(targetType, targetId));
      assert.equal(submitted.status, 201, JSON.stringify(await submitted.clone().json()));
      const result = await submitted.json();
      reportIds.push(Number(result.id));
      const row = await prisma.report.findUniqueOrThrow({ where: { reportId: Number(result.id) } });
      assert.equal(row.submittedByStudentId, viewer.userId);
      assert.equal(row.targetUserId, targetType === "user" ? targetId : null);
      assert.equal(row.targetOutingId, targetType === "outing" ? targetId : null);
      assert.equal(row.targetAnnouncementId, targetType === "announcement" ? targetId : null);
      assert.equal(row.decidedAt, null);
    }

    await prisma.user.updateMany({
      where: { userId: { in: [host.userId, participant.userId, organizer.userId] } },
      data: { accountState: "deactivated", deletedAt: new Date(), deletedByAdminId: absolute.userId },
    });

    const feed = await read("/api/outings");
    assert.equal(feed.status, 200);
    assert.ok(!feed.json.outings.some((item) => item.id === String(outingId)));
    const recommended = await read("/api/outings/recommended");
    assert.equal(recommended.status, 200);
    assert.ok(!recommended.json.recommendations.some((item) => item.id === String(outingId)));
    assert.equal((await read(`/api/outings/${outingId}`)).status, 404);
    const hiddenJoin = await join();
    assert.equal(hiddenJoin.status, 404);
    assert.equal((await hiddenJoin.json()).error.code, "OUTING_NOT_FOUND");
    const repeatSave = await fetch(`${url}/api/outings/${outingId}/save`, {
      method: "PUT", headers: { Cookie: cookie, Origin: url },
    });
    assert.equal(repeatSave.status, 404);
    assert.equal(await prisma.participation.count({
      where: { outingId, studentId: viewer.userId },
    }), 0, "a hidden outing must not gain a new join request");
    // Existing historical requests stay stored, but must not reopen a hidden
    // outing or reveal a deleted host's mutually consented contact.
    await prisma.participation.create({
      data: {
        outingId, studentId: viewer.userId, joinStatus: "accepted",
        studentContactConsent: true, hostContactConsent: true,
      },
    });
    const participating = await read("/api/outings/participating");
    assert.equal(participating.status, 200);
    assert.ok(!participating.json.outings.some((item) => item.id === String(outingId)));
    const savedOutings = await read("/api/outings/saved?scope=upcoming");
    assert.equal(savedOutings.status, 200);
    assert.ok(!savedOutings.json.outings.some((item) => item.id === String(outingId)));
    const reminders = await read("/api/outings/saved?scope=reminders");
    assert.ok(!reminders.json.outings.some((item) => item.id === String(outingId)));
    assert.equal(await prisma.savedOuting.count({ where: { outingId, studentId: viewer.userId } }), 1);
    assert.equal((await read(`/api/outings/${outingId}/participation`)).status, 404);
    const consent = await fetch(`${url}/api/outings/${outingId}/participation/contact-consent`, {
      method: "PATCH",
      headers: { Cookie: cookie, Origin: url, "Content-Type": "application/json" },
      body: JSON.stringify({ consent: true }),
    });
    assert.equal(consent.status, 404);
    const withdraw = await fetch(`${url}/api/outings/${outingId}/participation`, {
      method: "DELETE", headers: { Cookie: cookie, Origin: url },
    });
    assert.equal(withdraw.status, 404);
    assert.equal(await prisma.participation.count({ where: { outingId } }), 1);
    for (const [targetType, targetId] of [
      ["user", host.userId],
      ["outing", outingId],
      ["announcement", announcementId],
    ]) {
      assert.equal((await report(reportBody(targetType, targetId))).status, 404);
    }
    assert.equal(await prisma.report.count({ where: { reportId: { in: reportIds } } }), 3);

    // The visible outing keeps the deleted participant in its count/history,
    // but neither the public detail nor the host's request list reveals them.
    const visibleAfterDeletion = await read(`/api/outings/${participantOutingId}`);
    assert.equal(visibleAfterDeletion.status, 200);
    assert.equal(visibleAfterDeletion.json.approvedParticipants, 1);
    assert.deepEqual(visibleAfterDeletion.json.participants[0], { id: null, fullName: "Deleted account" });
    const requestsAfterDeletion = await read(`/api/outings/${participantOutingId}/participation/requests`);
    assert.equal(requestsAfterDeletion.status, 200);
    assert.equal(requestsAfterDeletion.json.requests[0].fullName, "Deleted account");
    assert.equal(requestsAfterDeletion.json.requests[0].studentId, null);
    assert.equal(requestsAfterDeletion.json.requests[0].academicYear, null);
    assert.equal(requestsAfterDeletion.json.requests[0].gender, null);
    assert.equal(requestsAfterDeletion.json.requests[0].studentContact, null);
    const hostConsent = await fetch(`${url}/api/outings/${participantOutingId}/participation/${participant.userId}/contact-consent`, {
      method: "PATCH",
      headers: { Cookie: cookie, Origin: url, "Content-Type": "application/json" },
      body: JSON.stringify({ consent: true }),
    });
    assert.equal(hostConsent.status, 404);

    const announcements = await read("/api/announcements");
    assert.equal(announcements.status, 200);
    assert.ok(!announcements.json.announcements.some((item) => item.id === String(announcementId)));
    const saved = await read("/api/announcements/saved");
    assert.equal(saved.status, 200);
    assert.ok(!saved.json.announcements.some((item) => item.id === String(announcementId)));
    assert.equal((await read(`/api/announcements/${announcementId}`)).status, 404);
    const save = await fetch(`${url}/api/announcements/${announcementId}/save`, {
      method: "PUT", headers: { Cookie: cookie, Origin: url },
    });
    assert.equal(save.status, 404);
    const kept = await prisma.savedAnnouncement.count({ where: { announcementId } });
    assert.equal(kept, 1, "historical save is retained");
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (created.length) {
      await prisma.report.deleteMany({ where: { reportId: { in: reportIds } } });
      await prisma.user.updateMany({
        where: { userId: { in: created }, deletedAt: { not: null } },
        data: { deletedAt: null, deletedByAdminId: null, accountState: "deactivated" },
      });
      if (announcementId) {
        await prisma.savedAnnouncement.deleteMany({ where: { announcementId } });
      }
      if (announcementId) await prisma.announcement.delete({ where: { announcementId } });
      if (organizationId) await prisma.organization.delete({ where: { organizationId } });
      if (outingId) {
        await prisma.savedOuting.deleteMany({ where: { outingId } });
        await prisma.participation.deleteMany({ where: { outingId } });
        await prisma.outing.delete({ where: { outingId } });
      }
      await prisma.userBlock.deleteMany({
        where: { blockingUserId: { in: created }, blockedUserId: { in: created } },
      });
      if (participantOutingId) {
        await prisma.participation.deleteMany({ where: { outingId: participantOutingId } });
        await prisma.outing.delete({ where: { outingId: participantOutingId } });
      }
      if (interestId) {
        await prisma.studentInterest.deleteMany({ where: { interestId } });
        await prisma.interest.delete({ where: { interestId } });
      }
      await prisma.session.deleteMany({ where: { userId: { in: created } } });
      await prisma.$transaction(async (tx) => {
        await tx.student.deleteMany({ where: { userId: { in: created } } });
        await tx.organizer.deleteMany({ where: { userId: { in: created } } });
        await tx.user.deleteMany({ where: { userId: { in: created } } });
      });
    }
    await prisma.$disconnect();
  }
});
