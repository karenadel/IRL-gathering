import assert from "node:assert/strict";
import test, { before, after } from "node:test";
import bcrypt from "bcryptjs";
import "dotenv/config";
import { requireDisposableDatabase } from "../../scripts/test-env.mjs";
requireDisposableDatabase();
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_MAIL_TRANSPORT = "memory";
const { app } = await import("../dist/src/app.js");
const { prisma } = await import("../dist/src/config/prisma.js");
const tag = `queues-${Date.now()}-${process.pid}`, password = "CorrectHorse!2345";
const users = {}, cookies = {}, ids = [];
let server, base, venue, adminVenue, interest, outing, organization, announcement, report;
async function call(who, path, method = "GET", body) {
  const response = await fetch(`${base}${path}`, { method, headers: {
    Origin: base, ...(cookies[who] ? { Cookie: cookies[who] } : {}),
    ...(body === undefined ? {} : { "Content-Type": "application/json" }),
  }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
  const text = await response.text();
  return { status: response.status, json: text ? JSON.parse(text) : null, cookie: response.headers.get("set-cookie")?.split(";")[0] };
}
async function expect(who, path, status = 200, method = "GET", body) {
  const result = await call(who, path, method, body);
  assert.equal(result.status, status, `${method} ${path}: ${JSON.stringify(result.json)}`);
  return result.json;
}
before(async () => {
  server = app.listen(0); await new Promise(resolve => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  const hash = await bcrypt.hash(password, 4);
  for (const [name, role] of [["admin", "administrator"], ["mod", "moderator"], ["pending", "moderator"], ["student", "student"], ["student2", "student"], ["organizer", "organizer"]]) {
    const user = await prisma.$transaction(async tx => {
      const user = await tx.user.create({ data: {
      fullName: `${tag} ${name}`, email: `${tag}.${name}@irlg.test`, passwordHash: hash,
      contact: "+201000000096", role, gender: "female", emailVerifiedAt: new Date(),
    } });
    if (role === "administrator") await tx.administrator.create({ data: { userId: user.userId } });
    if (role === "student") await tx.student.create({ data: { userId: user.userId, academicYear: 2, onboardingCompletedAt: new Date() } });
    if (role === "organizer") await tx.organizer.create({ data: { userId: user.userId } });
    if (role === "moderator") await tx.moderator.create({ data: {
      userId: user.userId, approvalStatus: name === "mod" ? "approved" : "pending",
      ...(name === "mod" ? { decidedAt: new Date(), decidedByAdminId: users.admin.userId } : {}),
    } });
      return user;
    });
    users[name] = user; ids.push(user.userId);
    const login = await call(null, "/api/auth/login", "POST", { email: user.email, password });
    assert.equal(login.status, 200); assert.ok(login.cookie); cookies[name] = login.cookie;
  }
  venue = await prisma.venue.create({ data: { venueName: tag, generalArea: "Giza", address: "Private address", createdByStudentId: users.student.userId, createdAt: new Date() } });
  adminVenue = await prisma.venue.create({ data: { venueName: `${tag}-admin`, generalArea: "Cairo", address: "Admin address", createdByAdminId: users.admin.userId, createdAt: new Date() } });
  interest = await prisma.interest.create({ data: { interestName: tag, isCustom: true, createdByStudentId: users.student.userId } });
  outing = await prisma.outing.create({ data: {
    title: tag, description: "Moderation fixture", hostStudentId: users.student.userId,
    interestId: interest.interestId, venueId: venue.venueId, capacity: 2, audienceGender: "male",
    startAt: new Date(Date.now() + 86_400_000), endAt: new Date(Date.now() + 100_000_000),
  } });
  organization = await prisma.organization.create({ data: { organizerId: users.organizer.userId, organizationName: tag, organizationType: "Technology" } });
  announcement = await prisma.announcement.create({ data: {
    organizationId: organization.organizationId, createdByOrganizerId: users.organizer.userId,
    title: tag, description: "Draft fixture", category: "Technology",
    publishStartAt: new Date(Date.now() - 60_000), publishEndAt: new Date(Date.now() + 86_400_000),
  } });
  report = await prisma.report.create({ data: { submittedByStudentId: users.student.userId, targetOutingId: outing.outingId, severity: "high", reason: `Detailed report ${tag}` } });
});
after(async () => {
  try {
    if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
    await prisma.$transaction(async tx => {
      await tx.report.deleteMany({ where: { submittedByStudentId: { in: ids } } });
      await tx.savedAnnouncement.deleteMany({ where: { studentId: { in: ids } } });
      await tx.announcement.deleteMany({ where: { createdByOrganizerId: { in: ids } } });
      await tx.organization.deleteMany({ where: { organizerId: { in: ids } } });
      await tx.outing.deleteMany({ where: { hostStudentId: { in: ids } } });
      await tx.venue.deleteMany({ where: { OR: [{ createdByStudentId: { in: ids } }, { createdByAdminId: { in: ids } }] } });
      await tx.interest.deleteMany({ where: { createdByStudentId: { in: ids } } });
      await tx.session.deleteMany({ where: { userId: { in: ids } } });
      for (const model of [tx.moderator, tx.organizer, tx.student, tx.administrator]) await model.deleteMany({ where: { userId: { in: ids } } });
      await tx.user.deleteMany({ where: { userId: { in: ids } } });
    });
  } finally { await prisma.$disconnect(); }
});

test("Moderation directories enforce approved moderator access; reports are shared with admin", async () => {
  for (const path of ["venues", "announcements", "outings", "reports"]) {
    const url = `/api/moderation/${path}`;
    await expect(null, url, 401);
    for (const who of ["student", "organizer", "pending"]) await expect(who, url, 403);
    await expect("mod", url);
    await expect("admin", url, path === "reports" ? 200 : 403);
  }
});
test("Moderator venues search, creator source, metadata and paging", async () => {
  const student = await expect("mod", `/api/moderation/venues?source=student&search=${tag}`);
  assert.deepEqual(student.venues.map(v => v.id), [String(venue.venueId)]);
  assert.equal(student.venues[0].createdByStudentId, String(users.student.userId));
  assert.equal(student.venues[0].outingCount, 1); assert.ok(student.venues[0].createdAt);
  const admin = await expect("mod", `/api/moderation/venues?source=admin&search=${tag}`);
  assert.deepEqual(admin.venues.map(v => v.id), [String(adminVenue.venueId)]);
  assert.deepEqual((await expect("mod", "/api/moderation/venues?page=999999")).venues, []);
  for (const query of ["page=0", "source=organizer", "unknown=true"]) await expect("mod", `/api/moderation/venues?${query}`, 400);
});
test("Moderator announcements include drafts and real detail, with validated filters", async () => {
  const data = await expect("mod", `/api/moderation/announcements?state=draft&organizationId=${organization.organizationId}&search=${tag}`);
  assert.deepEqual(data.announcements.map(a => a.id), [String(announcement.announcementId)]);
  const detail = await expect("mod", `/api/moderation/announcements/${announcement.announcementId}`);
  assert.equal(detail.announcement.id, String(announcement.announcementId));
  for (const query of ["state=nonsense", "organizationId=-1", "page=0"]) await expect("mod", `/api/moderation/announcements?${query}`, 400);
  await expect("mod", "/api/moderation/announcements/2147483647", 404);
});
test("Moderator outing access ignores student audience, removal hides details and restore restores them", async () => {
  const path = `/api/moderation/outings/${outing.outingId}`;
  const data = await expect("mod", `/api/moderation/outings?search=${tag}&venueId=${venue.venueId}`);
  assert.ok(data.outings.some(o => o.id === String(outing.outingId)));
  assert.equal((await expect("mod", path)).outing.id, String(outing.outingId));
  await expect("mod", `${path}/remove`, 400, "POST", { reason: "" });
  await expect("mod", `${path}/remove`, 204, "POST", { reason: "Automated moderation review" });
  assert.ok((await prisma.outing.findUnique({ where: { outingId: outing.outingId } })).removedAt);
  await expect("student", `/api/outings/${outing.outingId}`, 404);
  await expect("mod", `${path}/restore`, 204, "POST");
  assert.equal((await prisma.outing.findUnique({ where: { outingId: outing.outingId } })).removedAt, null);
  for (const query of ["status=nonsense", "venueId=0", "page=0", "from=2027-02-01&to=2027-01-01"]) await expect("mod", `/api/moderation/outings?${query}`, 400);
});
test("Reports queue returns matching row and detail to both staff roles; bad filters fail", async () => {
  for (const who of ["mod", "admin"]) {
    const data = await expect(who, `/api/moderation/reports?targetType=outing&severity=high&search=${tag}`);
    assert.ok(data.reports.some(r => r.id === String(report.reportId)));
    assert.equal((await expect(who, `/api/moderation/reports/${report.reportId}`)).report.id, String(report.reportId));
  }
  for (const query of ["targetType=nonsense", "severity=urgent", "page=0", "from=2027-02-01&to=2027-01-01"]) await expect("mod", `/api/moderation/reports?${query}`, 400);
  await expect("mod", "/api/moderation/reports/2147483647", 404);
});

test("Hottest announcements rank current published items by saves, honor limits and preserve own saved state", async () => {
  const created = [];
  for (let i = 0; i < 3; i++) created.push(await prisma.announcement.create({ data: {
    organizationId: organization.organizationId, createdByOrganizerId: users.organizer.userId,
    title: `${tag} hot ${i}`, description: "Published ranking fixture", category: "Technology",
    publishStartAt: new Date(Date.now() - 60_000), publishEndAt: new Date(Date.now() + 86_400_000), lifecycleState: "published",
  } }));
  await prisma.savedAnnouncement.createMany({ data: [
    { announcementId: created[0].announcementId, studentId: users.student.userId },
    { announcementId: created[0].announcementId, studentId: users.student2.userId },
    { announcementId: created[1].announcementId, studentId: users.student2.userId },
    { announcementId: announcement.announcementId, studentId: users.student.userId },
    { announcementId: announcement.announcementId, studentId: users.student2.userId },
  ] });
  const url = `/api/announcements?sort=most_saved&limit=2&organizationId=${organization.organizationId}`;
  const data = await expect("student", url);
  assert.deepEqual(data.announcements.map(a => a.id), created.slice(0, 2).map(a => String(a.announcementId)));
  assert.deepEqual(data.announcements.map(a => a.savedCount), [2, 1]);
  assert.equal(data.announcements[0].isSaved, true);
  assert.equal(data.announcements[1].isSaved, false);
  const reload = await expect("student", url);
  assert.deepEqual(reload.announcements.map(a => a.id), data.announcements.map(a => a.id));
  for (const query of ["sort=hot", "limit=0", "limit=101", "limit=1.5"]) await expect("student", `/api/announcements?${query}`, 400);
});
