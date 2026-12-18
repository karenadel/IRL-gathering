import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";
import "dotenv/config";

const identity = (url) => {
  const parsed = new URL(url);
  return `${parsed.hostname.replace(/-pooler(?=\.)/, "").toLowerCase()}:${parsed.port}${parsed.pathname}:${parsed.searchParams.get("schema") ?? "public"}`;
};
if (
  process.env.TEST_DATABASE_ISOLATED !== "yes" ||
  !process.env.TEST_DATABASE_URL ||
  !process.env.DATABASE_URL ||
  identity(process.env.TEST_DATABASE_URL) === identity(process.env.DATABASE_URL)
) throw new Error("Deletion privacy checks require a distinct isolated test DB");
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_MAIL_TRANSPORT = "memory";
const { app } = await import("../dist/src/app.js");
const { prisma } = await import("../dist/src/config/prisma.js");
const { openApiDocument } = await import("../dist/src/openapi.js");

test("deleted identities are admin-only and cannot recover or change moderation state", async () => {
  const users = [];
  const suffix = `${Date.now()}-${process.pid}`;
  const password = "Test-only account password 42";
  const passwordHash = await bcrypt.hash(password, 4);
  let server;
  let sanctionId;
  const reportIds = [];
  let announcementId;
  let secondAnnouncementId;
  let organizationId;
  try {
    const create = async (role, name) => {
      const user = await prisma.$transaction(async (tx) => {
        const row = await tx.user.create({
          data: {
            email: `delete.privacy.${name}.${suffix}@${role === "student" ? "eng-st.cu.edu.eg" : "irlg.test"}`,
            fullName: `Privacy ${name}`, role, gender: "female",
            contact: "+201000000094", passwordHash, emailVerifiedAt: new Date(),
          },
        });
        if (role === "administrator") {
          await tx.administrator.create({ data: { userId: row.userId } });
        } else if (role === "moderator") {
          await tx.moderator.create({
            data: {
              userId: row.userId,
              approvalStatus: "approved",
              decidedAt: new Date(),
              decidedByAdminId: users[0],
            },
          });
        } else if (role === "organizer") {
          await tx.organizer.create({ data: { userId: row.userId } });
        } else {
          await tx.student.create({ data: { userId: row.userId, academicYear: 2, onboardingCompletedAt: new Date() } });
        }
        return row;
      });
      users.push(user.userId);
      return user;
    };
    const admin = await create("administrator", "admin");
    const moderator = await create("moderator", "moderator");
    const viewer = await create("student", "viewer");
    const target = await create("student", "target");
    const organizer = await create("organizer", "organizer");
    const organization = await prisma.organization.create({
      data: {
        organizerId: organizer.userId,
        organizationName: `Report org ${suffix}`,
        organizationType: "club",
      },
    });
    organizationId = organization.organizationId;
    const announcement = await prisma.announcement.create({
      data: {
        organizationId, createdByOrganizerId: organizer.userId,
        title: `Reported announcement ${suffix}`, description: "Visible before moderation",
        category: "events", lifecycleState: "published",
        publishStartAt: new Date(Date.now() - 60_000),
        publishEndAt: new Date(Date.now() + 86_400_000),
      },
    });
    announcementId = announcement.announcementId;
    await prisma.savedAnnouncement.create({ data: { studentId: viewer.userId, announcementId } });
    await prisma.userBlock.create({ data: { blockingUserId: viewer.userId, blockedUserId: target.userId } });
    const sanction = await prisma.accountSanction.create({
      data: { receivedByUserId: target.userId, issuedByUserId: admin.userId, sanctionType: "warning", reason: "Test history" },
    });
    sanctionId = sanction.sanctionId;

    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    const call = async (path, { method = "GET", cookie, body } = {}) => {
      const response = await fetch(`${base}${path}`, {
        method,
        headers: {
          ...(cookie ? { Cookie: cookie } : {}),
          ...(method !== "GET" ? { Origin: base } : {}),
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const text = await response.text();
      return { status: response.status, json: text ? JSON.parse(text) : null, cookie: response.headers.get("set-cookie")?.split(";")[0] };
    };
    const login = async (user) => {
      const result = await call("/api/auth/login", { method: "POST", body: { email: user.email, password } });
      assert.equal(result.status, 200);
      return result.cookie;
    };
    const adminCookie = await login(admin);
    const moderatorCookie = await login(moderator);
    const viewerCookie = await login(viewer);

    assert.equal((await call("/api/moderation/reports", { cookie: viewerCookie })).status, 403);
    assert.equal((await call("/api/moderation/reports", { cookie: moderatorCookie })).status, 200);
    assert.match(openApiDocument.paths["/api/moderation/reports"].get.description, /delet/i);
    assert.match(openApiDocument.paths["/api/moderation/reports/{reportId}/decision"].patch.description, /sanction/i);
    for (const reason of ["First account report for triage", "Second account report for triage"]) {
      const submitted = await call("/api/reports", {
        method: "POST", cookie: viewerCookie,
        body: { targetType: "user", targetId: target.userId, severity: "medium", reason },
      });
      assert.equal(submitted.status, 201, JSON.stringify(submitted.json));
      reportIds.push(Number(submitted.json.id));
    }
    const queue = await call("/api/moderation/reports?status=pending", { cookie: moderatorCookie });
    assert.equal(queue.status, 200);
    assert.ok(reportIds.every((id) => queue.json.reports.some((report) => report.id === String(id))));
    const adminDecision = await call(`/api/moderation/reports/${reportIds[1]}/decision`, {
      method: "PATCH", cookie: adminCookie, body: { decisionType: "dismissed", reason: "Admin triage" },
    });
    assert.equal(adminDecision.status, 200, JSON.stringify(adminDecision.json));
    assert.equal((await prisma.report.findUniqueOrThrow({ where: { reportId: reportIds[1] } })).decidedByModeratorId, admin.userId);
    assert.equal((await call(`/api/moderation/reports/${reportIds[0]}/decision`, {
      method: "PATCH", cookie: moderatorCookie, body: { decisionType: "invalid" },
    })).status, 400);
    const decisions = await Promise.all([
      call(`/api/moderation/reports/${reportIds[0]}/decision`, {
        method: "PATCH", cookie: moderatorCookie, body: { decisionType: "dismissed", reason: "No policy violation found" },
      }),
      call(`/api/moderation/reports/${reportIds[0]}/decision`, {
        method: "PATCH", cookie: moderatorCookie, body: { decisionType: "dismissed" },
      }),
    ]);
    assert.deepEqual(decisions.map((result) => result.status).sort(), [200, 409]);
    const decided = await prisma.report.findUniqueOrThrow({ where: { reportId: reportIds[0] } });
    assert.equal(decided.decidedByModeratorId, moderator.userId);
    assert.ok(decided.decidedAt instanceof Date);
    assert.equal(decided.decisionType, "dismissed");
    assert.equal((await call("/api/moderation/reports?status=decided", { cookie: moderatorCookie }))
      .json.reports.some((report) => report.id === String(reportIds[0])), true);

    const announcementReport = await call("/api/reports", {
      method: "POST", cookie: viewerCookie,
      body: {
        targetType: "announcement", targetId: announcementId,
        severity: "high", reason: "Please remove this misleading announcement",
      },
    });
    assert.equal(announcementReport.status, 201, JSON.stringify(announcementReport.json));
    const contentReportId = Number(announcementReport.json.id);
    reportIds.push(contentReportId);
    const removalPath = `/api/moderation/reports/${contentReportId}/remove-announcement`;
    assert.equal((await call(removalPath, { method: "PATCH", cookie: moderatorCookie })).status, 409);
    assert.equal((await call(removalPath, { method: "PATCH", cookie: adminCookie })).status, 409);
    assert.equal((await call(`/api/announcements/${announcementId}`, { cookie: viewerCookie })).status, 200);
    assert.equal((await call(`/api/moderation/reports/${contentReportId}/decision`, {
      method: "PATCH", cookie: moderatorCookie, body: { decisionType: "resolved", reason: "Remove misleading content" },
    })).status, 200);
    assert.equal((await call(removalPath, { method: "PATCH", cookie: moderatorCookie })).status, 204);
    assert.equal((await call(removalPath, { method: "PATCH", cookie: moderatorCookie })).status, 409);
    assert.equal((await call(`/api/announcements/${announcementId}`, { cookie: viewerCookie })).status, 404);
    const storedAnnouncement = await prisma.announcement.findUniqueOrThrow({ where: { announcementId } });
    assert.equal(storedAnnouncement.deletedByUserId, moderator.userId);
    assert.ok(storedAnnouncement.deletedAt instanceof Date);
    assert.equal(await prisma.savedAnnouncement.count({ where: { announcementId } }), 1);
    assert.match(openApiDocument.paths["/api/moderation/reports/{reportId}/remove-announcement"].patch.description, /saved/i);

    assert.equal((await call("/api/moderation/announcements", { cookie: adminCookie })).status, 200);
    assert.equal((await call("/api/moderation/outings", { cookie: adminCookie })).status, 200);
    const secondAnnouncement = await prisma.announcement.create({
      data: {
        organizationId, createdByOrganizerId: organizer.userId,
        title: `Admin reported announcement ${suffix}`, description: "Removed by an administrator",
        category: "events", lifecycleState: "published",
        publishStartAt: new Date(Date.now() - 60_000),
        publishEndAt: new Date(Date.now() + 86_400_000),
      },
    });
    secondAnnouncementId = secondAnnouncement.announcementId;
    const secondReport = await call("/api/reports", {
      method: "POST", cookie: viewerCookie,
      body: {
        targetType: "announcement", targetId: secondAnnouncementId,
        severity: "medium", reason: "Administrator should remove this announcement",
      },
    });
    assert.equal(secondReport.status, 201, JSON.stringify(secondReport.json));
    const secondReportId = Number(secondReport.json.id);
    reportIds.push(secondReportId);
    assert.equal((await call(`/api/moderation/reports/${secondReportId}/decision`, {
      method: "PATCH", cookie: adminCookie, body: { decisionType: "resolved", reason: "Confirmed misleading" },
    })).status, 200);
    assert.equal((await call(`/api/moderation/reports/${secondReportId}/remove-announcement`, {
      method: "PATCH", cookie: adminCookie,
    })).status, 204);
    const removedByAdmin = await prisma.announcement.findUniqueOrThrow({ where: { announcementId: secondAnnouncementId } });
    assert.equal(removedByAdmin.deletedByUserId, admin.userId);
    assert.ok(removedByAdmin.deletedAt instanceof Date);

    await prisma.user.update({
      where: { userId: target.userId },
      data: { accountState: "deactivated", deletedAt: new Date(), deletedByAdminId: admin.userId },
    });

    for (const cookie of [moderatorCookie, adminCookie]) {
      const list = await call("/api/moderation/users?state=all", { cookie });
      assert.equal(list.status, 200);
      assert.ok(!list.json.users.some((u) => u.id === String(target.userId)));
    }
    assert.equal((await call("/api/moderation/users?state=deleted", { cookie: moderatorCookie })).status, 403);
    const archived = await call("/api/moderation/users?state=deleted", { cookie: adminCookie });
    assert.equal(archived.status, 200);
    assert.ok(archived.json.users.some((u) => u.id === String(target.userId) && u.deletedAt));
    const moderatorReports = await call("/api/moderation/reports?status=all", { cookie: moderatorCookie });
    assert.equal(moderatorReports.status, 200);
    assert.ok(!moderatorReports.json.reports.some((report) => reportIds.slice(0, 2).includes(Number(report.id))));
    assert.equal((await call(`/api/moderation/reports/${reportIds[1]}/decision`, {
      method: "PATCH", cookie: moderatorCookie, body: { decisionType: "resolved" },
    })).status, 404);
    const adminReports = await call("/api/moderation/reports?status=all", { cookie: adminCookie });
    assert.equal(adminReports.status, 200);
    assert.ok(reportIds.every((id) => adminReports.json.reports.some((report) => report.id === String(id))));
    const detail = await call(`/api/admin/accounts/${target.userId}`, { cookie: adminCookie });
    assert.equal(detail.status, 200);
    assert.equal(detail.json.account.deletedByAdminId, String(admin.userId));
    assert.ok(detail.json.account.deletedAt);
    const hiddenHistory = await call(`/api/moderation/account-sanctions?userId=${target.userId}`, { cookie: moderatorCookie });
    assert.equal(hiddenHistory.status, 200);
    assert.deepEqual(hiddenHistory.json.sanctions, []);
    const missingHistory = await call("/api/moderation/account-sanctions?userId=2147483647", { cookie: moderatorCookie });
    assert.equal(missingHistory.status, 200);
    assert.deepEqual(missingHistory.json.sanctions, []);
    const history = await call(`/api/moderation/account-sanctions?userId=${target.userId}`, { cookie: adminCookie });
    assert.equal(history.status, 200);
    assert.equal(history.json.sanctions.length, 1);

    const blocks = await call("/api/blocks", { cookie: viewerCookie });
    assert.equal(blocks.status, 200);
    assert.equal(blocks.json.blocks[0].user.fullName, "Deleted account");
    assert.equal(blocks.json.blocks[0].user.role, null);
    assert.equal((await call(`/api/blocks/${target.userId}`, { method: "PUT", cookie: viewerCookie })).status, 404);
    const reset = await call("/api/auth/password-resets", { method: "POST", body: { email: target.email } });
    assert.equal(reset.status, 202);
    assert.equal(await prisma.passwordReset.count({ where: { userId: target.userId } }), 0);
    assert.equal((await call(`/api/moderation/account-sanctions/${sanctionId}/revoke`, {
      method: "POST", cookie: adminCookie,
    })).status, 409);
    assert.equal((await call(`/api/moderation/users/${target.userId}/account-sanctions`, {
      method: "POST", cookie: adminCookie, body: { type: "warning", reason: "Not allowed" },
    })).status, 409);
    assert.equal((await prisma.user.findUnique({ where: { userId: target.userId } })).accountState, "deactivated");
    assert.match(openApiDocument.paths["/api/moderation/users"].get.description, /delet/i);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (users.length) {
      await prisma.user.updateMany({
        where: { userId: { in: users }, deletedAt: { not: null } },
        data: { deletedAt: null, deletedByAdminId: null, accountState: "deactivated" },
      });
      await prisma.userBlock.deleteMany({ where: { OR: [
        { blockingUserId: { in: users } }, { blockedUserId: { in: users } },
      ] } });
      await prisma.report.deleteMany({ where: { reportId: { in: reportIds } } });
      for (const id of [announcementId, secondAnnouncementId].filter(Boolean)) {
        await prisma.savedAnnouncement.deleteMany({ where: { announcementId: id } });
        await prisma.announcement.delete({ where: { announcementId: id } });
      }
      if (organizationId) await prisma.organization.delete({ where: { organizationId } });
      if (sanctionId) await prisma.accountSanction.delete({ where: { sanctionId } });
      await prisma.passwordReset.deleteMany({ where: { userId: { in: users } } });
      await prisma.session.deleteMany({ where: { userId: { in: users } } });
      await prisma.$transaction(async (tx) => {
        await tx.student.deleteMany({ where: { userId: { in: users } } });
        await tx.organizer.deleteMany({ where: { userId: { in: users } } });
        await tx.moderator.deleteMany({ where: { userId: { in: users } } });
        await tx.administrator.deleteMany({ where: { userId: { in: users } } });
        await tx.user.deleteMany({ where: { userId: { in: users } } });
      });
    }
    await prisma.$disconnect();
  }
});
