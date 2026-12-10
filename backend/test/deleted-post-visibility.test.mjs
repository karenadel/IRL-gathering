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
});

test("deleted hosts' outings and organizers' announcements disappear from student reads", async () => {
  const suffix = `${Date.now()}-${process.pid}`;
  const password = "Test-only passphrase!42";
  const hash = await bcrypt.hash(password, 4);
  const created = [];
  let outingId;
  let announcementId;
  let organizationId;
  let interestId;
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

    await prisma.user.updateMany({
      where: { userId: { in: [host.userId, organizer.userId] } },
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
    assert.equal(await prisma.participation.count({
      where: { outingId, studentId: viewer.userId },
    }), 0, "a hidden outing must not gain a new join request");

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
        await prisma.participation.deleteMany({ where: { outingId } });
        await prisma.outing.delete({ where: { outingId } });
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
