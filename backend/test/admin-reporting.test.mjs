import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import bcrypt from "bcryptjs";
import "dotenv/config";

if (!process.env.TEST_DATABASE_URL || !process.env.DATABASE_URL ||
  process.env.TEST_DATABASE_ISOLATED !== "yes") {
  throw new Error("Reporting test requires TEST_DATABASE_URL, DATABASE_URL and TEST_DATABASE_ISOLATED=yes");
}
const identity = (url) => {
  const parsed = new URL(url);
  return `${parsed.hostname.replace(/-pooler(?=\.)/, "")}${parsed.pathname}${parsed.searchParams.get("schema") ?? "public"}`;
};
if (identity(process.env.TEST_DATABASE_URL) === identity(process.env.DATABASE_URL)) {
  throw new Error("Reporting test must not use the configured database, even through a pooler");
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_MAIL_TRANSPORT = "memory";

const { app } = await import("../dist/src/app.js");
const { prisma } = await import("../dist/src/config/prisma.js");
const { openApiDocument } = await import("../dist/src/openapi.js");
const tag = `reporting-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const password = "CorrectHorse!2345";
const ids = [];
let admin, secondAdmin, student, moderator, target, unverified, deleted;
let reportPending, reportResolved, reportDismissed, linked, standalone, outing, venue, interest;
let baseline, server, baseUrl, adminCookie, studentCookie, moderatorCookie;

async function user(role, label, extras = {}) {
  const passwordHash = await bcrypt.hash(password, 4);
  const created = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email: `${tag}-${label}@irlg.test`, fullName: `${label} ${tag}`,
        passwordHash, contact: "+201000000098", gender: "female", role,
        emailVerifiedAt: new Date(), ...extras,
      },
    });
    if (role === "student") await tx.student.create({
      data: { userId: created.userId, academicYear: 2 },
    });
    if (role === "administrator") await tx.administrator.create({ data: { userId: created.userId } });
    if (role === "moderator") await tx.moderator.create({
      data: {
        userId: created.userId, approvalStatus: "approved", decidedAt: new Date(),
        decidedByAdminId: admin.userId,
      },
    });
    return created;
  });
  ids.push(created.userId);
  return created;
}

async function call(path, cookie) {
  const res = await fetch(new URL(path, baseUrl), {
    headers: cookie ? { Cookie: cookie } : {},
    signal: AbortSignal.timeout(30_000),
  });
  return { status: res.status, body: await res.json() };
}
async function login(account) {
  const res = await fetch(new URL("/api/auth/login", baseUrl), {
    method: "POST", headers: { "Content-Type": "application/json", Origin: baseUrl },
    body: JSON.stringify({ email: account.email, password }),
  });
  assert.equal(res.status, 200, await res.text());
  return res.headers.get("set-cookie").split(";")[0];
}

before(async () => {
  baseline = await Promise.all([
    prisma.user.count({ where: { role: "student", emailVerifiedAt: { not: null }, deletedAt: null } }),
    prisma.review.aggregate({ _avg: { rating: true }, _sum: { rating: true }, _count: { rating: true } }),
    prisma.report.count({ where: { decidedAt: null } }),
    prisma.report.count({ where: { decidedAt: { not: null } } }),
    prisma.accountSanction.count(),
    prisma.user.count({ where: { role: "organizer", emailVerifiedAt: { not: null }, deletedAt: null } }),
    prisma.announcement.count({ where: {
      lifecycleState: "published", publishStartAt: { lte: new Date() },
      publishEndAt: { gt: new Date() }, deletedAt: null,
      createdByOrganizer: { user: { deletedAt: null } },
    } }),
    prisma.review.count(),
    prisma.questCompletion.count(),
    prisma.questCompletion.findMany({ where: { quest: { badgeId: { not: null } } },
      select: { studentId: true, quest: { select: { badgeId: true } } } }),
  ]);
  admin = await user("administrator", "admin");
  secondAdmin = await user("administrator", "second-admin");
  await prisma.administrator.update({
    where: { userId: secondAdmin.userId },
    data: { createdByAdminId: admin.userId },
  });
  student = await user("student", "reporter");
  target = await user("student", "target");
  unverified = await user("student", "unverified", { emailVerifiedAt: null });
  deleted = await user("student", "deleted", {
    accountState: "deactivated", deletedAt: new Date(), deletedByAdminId: admin.userId,
  });
  moderator = await user("moderator", "moderator");
  venue = await prisma.venue.create({
    data: { venueName: tag, address: "private test address", createdByAdminId: admin.userId, createdAt: new Date() },
  });
  interest = await prisma.interest.create({
    data: { interestName: tag, createdByAdminId: admin.userId },
  });
  outing = await prisma.outing.create({
    data: {
      hostStudentId: student.userId, venueId: venue.venueId, interestId: interest.interestId,
      title: tag, description: "Test outing", startAt: new Date(Date.now() - 7200_000),
      endAt: new Date(Date.now() - 3600_000), capacity: 4, status: "completed",
    },
  });
  await prisma.review.create({ data: { studentId: target.userId, outingId: outing.outingId, rating: 4 } });
  reportPending = await prisma.report.create({
    data: { submittedByStudentId: student.userId, targetUserId: target.userId, severity: "low", reason: "Still pending" },
  });
  reportResolved = await prisma.report.create({
    data: {
      submittedByStudentId: student.userId, targetUserId: deleted.userId, severity: "high", reason: "Resolved report",
      decisionType: "resolved", decisionReason: "Reviewed", decidedByModeratorId: moderator.userId,
      decidedAt: new Date("2026-01-01T00:00:00Z"),
    },
  });
  reportDismissed = await prisma.report.create({
    data: {
      submittedByStudentId: student.userId, targetUserId: target.userId, severity: "low", reason: "Dismissed report",
      decisionType: "dismissed", decisionReason: "No breach", decidedByModeratorId: moderator.userId,
      decidedAt: new Date("2026-01-02T00:00:00Z"),
    },
  });
  linked = await prisma.accountSanction.create({
    data: {
      receivedByUserId: deleted.userId, issuedByUserId: admin.userId,
      reportId: reportResolved.reportId, sanctionType: "warning", reason: "Linked decision",
      issuedAt: new Date("2026-01-01T01:00:00Z"),
    },
  });
  standalone = await prisma.accountSanction.create({
    data: {
      receivedByUserId: target.userId, issuedByUserId: admin.userId,
      sanctionType: "suspension", reason: "Standalone sanction",
      issuedAt: new Date("2026-01-02T01:00:00Z"),
    },
  });
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  adminCookie = await login(admin);
  studentCookie = await login(student);
  moderatorCookie = await login(moderator);
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (ids.length) await prisma.$transaction(async (tx) => {
    await tx.session.deleteMany({ where: { userId: { in: ids } } });
    await tx.accountSanction.deleteMany({ where: { issuedByUserId: admin.userId } });
    await tx.report.deleteMany({ where: { submittedByStudentId: student.userId } });
    await tx.review.deleteMany({ where: { outingId: outing.outingId } });
    await tx.outing.deleteMany({ where: { outingId: outing.outingId } });
    await tx.venue.deleteMany({ where: { venueId: venue.venueId } });
    await tx.interest.deleteMany({ where: { interestId: interest.interestId } });
    await tx.moderator.deleteMany({ where: { userId: moderator.userId } });
    await tx.student.deleteMany({ where: { userId: { in: ids } } });
    await tx.user.update({ where: { userId: deleted.userId }, data: { deletedByAdminId: null, deletedAt: null } });
    await tx.administrator.updateMany({ where: { userId: { in: ids } }, data: { createdByAdminId: null } });
    await tx.administrator.deleteMany({ where: { userId: { in: ids } } });
    await tx.user.deleteMany({ where: { userId: { in: ids } } });
  });
  await prisma.$disconnect();
});

test("statistics are live aggregates including nullable review average and unresolved reports", async () => {
  const res = await call("/api/admin/statistics", adminCookie);
  assert.equal(res.status, 200);
  assert.equal(res.body.verifiedStudents, baseline[0] + 2);
  assert.equal(res.body.unresolvedReports, baseline[2] + 1);
  assert.equal(res.body.verifiedOrganizers, baseline[5]);
  assert.equal(res.body.publishedAnnouncements, baseline[6]);
  assert.equal(res.body.reviewsWritten, baseline[7] + 1);
  assert.equal(res.body.questCompletions, baseline[8]);
  assert.equal(res.body.badgesAwarded,
    new Set(baseline[9].map((row) => `${row.studentId}:${row.quest.badgeId}`)).size);
  assert.equal(
    res.body.averageOutingRating,
    ((baseline[1]._sum.rating ?? 0) + 4) / (baseline[1]._count.rating + 1),
  );
  assert.deepEqual(Object.keys(res.body).sort(), [
    "averageOutingRating", "badgesAwarded", "publishedAnnouncements",
    "questCompletions", "reviewsWritten", "unresolvedReports",
    "verifiedOrganizers", "verifiedStudents",
  ]);
  assert.ok(openApiDocument.paths["/api/admin/statistics"].get.responses["200"]);
});

test("quest performance and community feedback are live grouped and sortable tables", async () => {
  const quest = await call("/api/admin/reports/quests?sort=name", adminCookie);
  assert.equal(quest.status, 200);
  assert.equal(quest.body.groupedBy, "quest");
  assert.deepEqual(quest.body.rows.map((row) => row.name),
    quest.body.rows.map((row) => row.name).toSorted((a, b) => a.localeCompare(b)));
  assert.ok(openApiDocument.paths["/api/admin/reports/quests"].get.responses["200"]);

  const feedback = await call("/api/admin/reports/reviews?sort=rating", adminCookie);
  assert.equal(feedback.status, 200);
  assert.equal(feedback.body.groupedBy, "outing");
  assert.ok(feedback.body.rows.some((row) =>
    row.outingId === String(outing.outingId) && row.reviewCount === 1 && row.averageRating === 4));
  assert.ok(openApiDocument.paths["/api/admin/reports/reviews"].get.responses["200"]);
  assert.equal((await call("/api/admin/reports/quests?sort=unknown", adminCookie)).status, 400);
  assert.equal((await call("/api/admin/reports/reviews?sort[]=count", adminCookie)).status, 400);
});

test("moderation archive contains decided reports and both linked and standalone sanctions with filters/sort", async () => {
  const all = await call("/api/admin/reports/moderation", adminCookie);
  assert.equal(all.status, 200);
  assert.equal(all.body.decisionTotal, baseline[3] + 2);
  assert.equal(all.body.sanctionTotal, baseline[4] + 2);
  const resolvedDecision = all.body.decisions.find((row) => row.id === String(reportResolved.reportId));
  assert.ok(resolvedDecision && resolvedDecision.targetId === String(deleted.userId) &&
    resolvedDecision.decisionType === "resolved");
  assert.equal(resolvedDecision.submittedByName, student.fullName);
  assert.equal(resolvedDecision.targetName, deleted.fullName);
  assert.equal(resolvedDecision.decidedByName, moderator.fullName);
  const dismissedDecision = all.body.decisions.find((row) => row.id === String(reportDismissed.reportId));
  assert.ok(dismissedDecision);
  assert.equal(dismissedDecision.submittedByName, student.fullName);
  assert.equal(dismissedDecision.targetName, target.fullName);
  assert.equal(dismissedDecision.decidedByName, moderator.fullName);
  const linkedSanction = all.body.sanctions.find((row) => row.id === String(linked.sanctionId));
  assert.ok(linkedSanction);
  assert.equal(linkedSanction.receivedByName, deleted.fullName);
  assert.equal(linkedSanction.issuedByName, admin.fullName);
  assert.equal(linkedSanction.revokedByName, null);
  assert.equal(linkedSanction.reportReason, "Resolved report");
  assert.equal(linkedSanction.reportSeverity, "high");
  const standaloneSanction = all.body.sanctions.find((row) => row.id === String(standalone.sanctionId));
  assert.ok(standaloneSanction);
  assert.equal(standaloneSanction.receivedByName, target.fullName);
  assert.equal(standaloneSanction.issuedByName, admin.fullName);
  assert.equal(standaloneSanction.reportReason, null);
  assert.equal(standaloneSanction.reportSeverity, null);
  assert.ok(!all.body.decisions.some((row) => row.id === String(reportPending.reportId)));
  const resolved = await call("/api/admin/reports/moderation?decision=resolved&sanctionType=warning&sort=oldest", adminCookie);
  assert.equal(resolved.status, 200);
  assert.ok(resolved.body.decisions.some((row) => row.id === String(reportResolved.reportId)));
  assert.ok(!resolved.body.decisions.some((row) => row.id === String(reportDismissed.reportId)));
  assert.ok(resolved.body.sanctions.some((row) => row.id === String(linked.sanctionId) &&
    row.reportId === String(reportResolved.reportId)));
  assert.ok(!resolved.body.sanctions.some((row) => row.id === String(standalone.sanctionId)));
  const oldest = await call("/api/admin/reports/moderation?sort=oldest", adminCookie);
  for (const [rows, dateKey] of [[oldest.body.decisions, "decidedAt"], [oldest.body.sanctions, "issuedAt"]]) {
    assert.deepEqual(rows.map((row) => row[dateKey]), rows.map((row) => row[dateKey]).toSorted());
  }
  const standaloneResult = await call("/api/admin/reports/moderation?sanctionType=suspension", adminCookie);
  assert.ok(standaloneResult.body.sanctions.some((row) => row.id === String(standalone.sanctionId) && row.reportId === null));
  const emptyPage = await call("/api/admin/reports/moderation?page=100000", adminCookie);
  assert.equal(emptyPage.status, 200);
  assert.deepEqual(emptyPage.body.decisions, []);
  assert.deepEqual(emptyPage.body.sanctions, []);
  assert.ok(openApiDocument.paths["/api/admin/reports/moderation"].get.responses["200"]);
});

test("account details and administrator listings include actor names", async () => {
  const moderatorDetail = await call(`/api/admin/accounts/${moderator.userId}`, adminCookie);
  assert.equal(moderatorDetail.status, 200, JSON.stringify(moderatorDetail.body));
  assert.equal(moderatorDetail.body.account.moderator.decidedByName, admin.fullName);
  assert.equal(moderatorDetail.body.account.moderator.createdByName, null);
  assert.equal(moderatorDetail.body.account.deletedByName, null);
  assert.equal(moderatorDetail.body.account.deactivatedByName, null);

  const deletedDetail = await call(`/api/admin/accounts/${deleted.userId}`, adminCookie);
  assert.equal(deletedDetail.status, 200, JSON.stringify(deletedDetail.body));
  assert.equal(deletedDetail.body.account.deletedByName, admin.fullName);

  const secondDetail = await call(`/api/admin/accounts/${secondAdmin.userId}`, adminCookie);
  assert.equal(secondDetail.status, 200, JSON.stringify(secondDetail.body));
  assert.equal(secondDetail.body.account.administrator.createdByName, admin.fullName);

  const listing = await call(`/api/admin/administrators?search=${encodeURIComponent(secondAdmin.email)}`, adminCookie);
  assert.equal(listing.status, 200, JSON.stringify(listing.body));
  const entry = listing.body.administrators.find((row) => row.id === String(secondAdmin.userId));
  assert.ok(entry);
  assert.equal(entry.createdByName, admin.fullName);
  assert.equal(entry.deletedByName, null);
  assert.equal(entry.deactivatedByName, null);
});

test("both endpoints reject non-admins and bad report filters", async () => {
  for (const path of ["/api/admin/statistics", "/api/admin/reports/moderation",
    "/api/admin/reports/quests", "/api/admin/reports/reviews"]) {
    assert.equal((await call(path)).status, 401);
    assert.equal((await call(path, studentCookie)).status, 403);
    assert.equal((await call(path, moderatorCookie)).status, 403);
  }
  for (const query of ["page=0", "page=100001", "page[]=1", "sort=unknown", "decision=pending", "sanctionType[]=ban"]) {
    assert.equal((await call(`/api/admin/reports/moderation?${query}`, adminCookie)).status, 400);
  }
});
