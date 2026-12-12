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
  throw new Error("Quests test requires a distinct, explicitly isolated test database");
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_MAIL_TRANSPORT = "memory";

const { app } = await import("../dist/src/app.js");
const { prisma } = await import("../dist/src/config/prisma.js");
const { openApiDocument } = await import("../dist/src/openapi.js");

test("quest definitions, derived progress, one-time procedure award and leaderboard", async () => {
  for (const path of ["/api/admin/quests", "/api/admin/badges", "/api/quests",
    "/api/quests/{questId}/complete", "/api/quests/badges", "/api/quests/leaderboard"]) {
    assert.ok(openApiDocument.paths[path], `missing Swagger path ${path}`);
  }
  const suffix = `${Date.now()}-${process.pid}`;
  const password = "Test-only passphrase!42";
  const hash = await bcrypt.hash(password, 4);
  const userIds = [];
  const questIds = [];
  const badgeIds = [];
  const outingIds = [];
  let interestId, server, base;

  async function account(role, label) {
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({ data: {
        email: `quest.${label}.${suffix}@eng-st.cu.edu.eg`, fullName: `Quest ${label}`,
        role, passwordHash: hash, gender: "female", contact: "+201000000094",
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
    const achiever = await account("student", "achiever");
    const racer = await account("student", "racer");
    const deleted = await account("student", "deleted");
    const venue = await prisma.venue.findFirst({ select: { venueId: true } });
    assert.ok(venue, "isolated DB needs a seeded venue");
    interestId = (await prisma.interest.create({ data: {
      interestName: `Quest ${suffix}`, createdByStudentId: achiever.userId, isCustom: true,
    } })).interestId;
    const outingData = {
      description: "Quest test outing", venueId: venue.venueId, interestId,
      startAt: new Date(Date.now() - 172_800_000), endAt: new Date(Date.now() - 86_400_000),
      capacity: 5, status: "completed",
    };
    const hosted = await prisma.outing.create({ data: {
      ...outingData, title: `Hosted ${suffix}`, hostStudentId: achiever.userId,
    } });
    const guest1 = await prisma.outing.create({ data: {
      ...outingData, title: `Guest one ${suffix}`, hostStudentId: racer.userId,
    } });
    const guest2 = await prisma.outing.create({ data: {
      ...outingData, title: `Guest two ${suffix}`, hostStudentId: racer.userId,
    } });
    const open = await prisma.outing.create({ data: {
      ...outingData, title: `Open ${suffix}`, hostStudentId: racer.userId, status: "open",
    } });
    outingIds.push(hosted.outingId, guest1.outingId, guest2.outingId, open.outingId);
    for (const [outing, attendanceStatus] of [[guest1, "attended"], [guest2, "attended"], [open, "attended"]]) {
      await prisma.participation.create({ data: {
        studentId: achiever.userId, outingId: outing.outingId,
        joinStatus: "accepted", attendanceStatus,
      } });
    }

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
    const [adminCookie, achieverCookie, racerCookie] =
      await Promise.all([admin, achiever, racer].map(login));
    const send = (cookie, path, method = "GET", body) =>
      fetch(`${base}${path}`, {
        method, headers: { Cookie: cookie, Origin: base, ...(body ? { "Content-Type": "application/json" } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });

    assert.equal((await send(achieverCookie, "/api/admin/quests")).status, 403);
    assert.equal((await fetch(`${base}/api/quests`)).status, 401);
    assert.equal((await send(adminCookie, "/api/admin/quests", "POST", {
      questName: "Bad", questType: "free_text", targetValue: 1, rewardPoints: 1,
      startAt: new Date().toISOString(), endAt: new Date(Date.now() + 60_000).toISOString(),
    })).status, 400);
    assert.equal((await send(adminCookie, "/api/admin/quests", "POST", {
      questName: "Backwards", questType: "outings_hosted", targetValue: 1, rewardPoints: 1,
      startAt: new Date(Date.now() + 60_000).toISOString(), endAt: new Date().toISOString(),
    })).status, 400);
    assert.equal((await send(adminCookie, "/api/admin/quests", "POST", {
      questName: "Extra", questType: "outings_hosted", targetValue: 1, rewardPoints: 1,
      startAt: new Date().toISOString(), endAt: new Date(Date.now() + 60_000).toISOString(), points: 3,
    })).status, 400);

    const badgeResponse = await send(adminCookie, "/api/admin/badges", "POST", {
      badgeName: `Host badge ${suffix}`, description: "Hosted a completed outing",
      badgeImageUrl: "https://example.com/badge.png",
    });
    assert.equal(badgeResponse.status, 201);
    const badge = await badgeResponse.json();
    badgeIds.push(Number(badge.id));

    const window = {
      startAt: new Date(Date.now() - 60_000).toISOString(),
      endAt: new Date(Date.now() + 3_600_000).toISOString(),
    };
    const hostResponse = await send(adminCookie, "/api/admin/quests", "POST", {
      ...window, questName: `Host quest ${suffix}`, description: "Host once",
      questType: "outings_hosted", targetValue: 1, rewardPoints: 10, badgeId: Number(badge.id),
    });
    assert.equal(hostResponse.status, 201);
    const hostQuest = await hostResponse.json();
    questIds.push(Number(hostQuest.id));
    const attendResponse = await send(adminCookie, "/api/admin/quests", "POST", {
      ...window, questName: `Attend quest ${suffix}`, questType: "outings_attended",
      targetValue: 2, rewardPoints: 5,
    });
    assert.equal(attendResponse.status, 201);
    const attendQuest = await attendResponse.json();
    questIds.push(Number(attendQuest.id));
    const unfinishedResponse = await send(adminCookie, "/api/admin/quests", "POST", {
      ...window, questName: `Unfinished quest ${suffix}`, questType: "outings_attended",
      targetValue: 3, rewardPoints: 7,
    });
    assert.equal(unfinishedResponse.status, 201);
    const unfinishedQuest = await unfinishedResponse.json();
    questIds.push(Number(unfinishedQuest.id));

    const list = await (await send(achieverCookie, "/api/quests")).json();
    const hostView = list.quests.find((quest) => quest.id === hostQuest.id);
    const attendView = list.quests.find((quest) => quest.id === attendQuest.id);
    const unfinishedView = list.quests.find((quest) => quest.id === unfinishedQuest.id);
    assert.equal(hostView.progress, 1);
    assert.equal(hostView.canComplete, true);
    assert.equal(attendView.progress, 2, "only completed outings count");
    assert.equal(attendView.canComplete, true);
    assert.equal(unfinishedView.progress, 2);
    assert.equal(unfinishedView.canComplete, false);

    const awarded = await send(achieverCookie, `/api/quests/${hostQuest.id}/complete`, "POST");
    assert.equal(awarded.status, 201);
    const award = await awarded.json();
    assert.equal(award.rewardPoints, 10);
    assert.equal(award.badge.name, `Host badge ${suffix}`);
    assert.equal((await send(achieverCookie, `/api/quests/${hostQuest.id}/complete`, "POST")).status, 409);
    assert.equal((await send(achieverCookie, `/api/quests/${unfinishedQuest.id}/complete`, "POST")).status, 409);
    assert.equal((await send(achieverCookie, "/api/quests/999999999/complete", "POST")).status, 404);
    assert.equal((await send(achieverCookie, `/api/quests/${attendQuest.id}/complete`, "POST")).status, 201);

    assert.equal((await send(adminCookie, `/api/admin/quests/${unfinishedQuest.id}`, "PATCH", {
      isEnabled: false,
    })).status, 200);
    assert.equal((await send(achieverCookie, `/api/quests/${unfinishedQuest.id}/complete`, "POST")).status, 409);
    assert.equal((await send(achieverCookie, "/api/quests")).status, 200);

    const earned = await (await send(achieverCookie, "/api/quests/badges")).json();
    assert.equal(earned.badges.some((entry) => entry.name === `Host badge ${suffix}`), true);

    const adminList = await (await send(adminCookie, "/api/admin/quests")).json();
    assert.equal(adminList.quests.find((quest) => quest.id === hostQuest.id).completionCount, 1);

    // Two simultaneous awards for an eligible student: the quest lock and
    // completion primary key must leave exactly one successful completion.
    const raceQuestResponse = await send(adminCookie, "/api/admin/quests", "POST", {
      ...window, questName: `Race quest ${suffix}`, questType: "outings_hosted",
      targetValue: 1, rewardPoints: 2,
    });
    assert.equal(raceQuestResponse.status, 201);
    const raceQuest = await raceQuestResponse.json();
    questIds.push(Number(raceQuest.id));
    const [first, second] = await Promise.all([
      send(racerCookie, `/api/quests/${raceQuest.id}/complete`, "POST"),
      send(racerCookie, `/api/quests/${raceQuest.id}/complete`, "POST"),
    ]);
    assert.deepEqual([first.status, second.status].sort(), [201, 409]);
    assert.equal(await prisma.questCompletion.count({
      where: { questId: Number(raceQuest.id), studentId: racer.userId },
    }), 1);

    const leaderboard = (await (await send(racerCookie, "/api/quests/leaderboard")).json()).leaderboard;
    const achieverRow = leaderboard.find((row) => row.student.id === String(achiever.userId));
    assert.equal(achieverRow.points, 15);
    assert.equal(achieverRow.badges, 1);

    // Deleted students keep their historical completion row but disappear from
    // the derived leaderboard.
    await prisma.questCompletion.create({ data: { studentId: deleted.userId, questId: Number(hostQuest.id) } });
    await prisma.user.update({ where: { userId: deleted.userId }, data: {
      accountState: "deactivated", deletedAt: new Date(), deletedByAdminId: admin.userId,
    } });
    const afterDelete = (await (await send(racerCookie, "/api/quests/leaderboard")).json()).leaderboard;
    assert.equal(afterDelete.some((row) => row.student.id === String(deleted.userId)), false);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (questIds.length) await prisma.questCompletion.deleteMany({ where: { questId: { in: questIds } } });
    if (questIds.length) await prisma.quest.deleteMany({ where: { questId: { in: questIds } } });
    if (badgeIds.length) await prisma.badge.deleteMany({ where: { badgeId: { in: badgeIds } } });
    if (outingIds.length) {
      await prisma.participation.deleteMany({ where: { outingId: { in: outingIds } } });
      await prisma.outing.deleteMany({ where: { outingId: { in: outingIds } } });
    }
    if (interestId) await prisma.interest.delete({ where: { interestId } });
    if (userIds.length) await prisma.$transaction(async (tx) => {
      await tx.session.deleteMany({ where: { userId: { in: userIds } } });
      // The deleted test student records the admin as deleter. Reassign that
      // audit link to a pre-existing administrator so the FK can be removed
      // without violating the paired deletion-audit check.
      const fallbackAdmin = await tx.administrator.findFirst({
        where: { userId: { notIn: userIds } }, select: { userId: true },
      });
      assert.ok(fallbackAdmin, "isolated DB needs a pre-existing administrator for cleanup");
      await tx.user.updateMany({
        where: { deletedByAdminId: { in: userIds } }, data: { deletedByAdminId: fallbackAdmin.userId },
      });
      await tx.student.deleteMany({ where: { userId: { in: userIds } } });
      await tx.administrator.deleteMany({ where: { userId: { in: userIds } } });
      await tx.user.deleteMany({ where: { userId: { in: userIds } } });
    });
    await prisma.$disconnect();
  }
});
