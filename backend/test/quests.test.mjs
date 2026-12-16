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
  const procedures = await prisma.$queryRaw`
    SELECT proname
    FROM pg_proc
    WHERE prokind = 'p'
      AND proname IN (
        'irl_update_profile', 'irl_submit_report', 'irl_complete_quest',
        'irl_create_badge', 'irl_set_quest_enabled'
      )
  `;
  assert.deepEqual(procedures.map((row) => row.proname).sort(), [
    "irl_complete_quest", "irl_create_badge", "irl_set_quest_enabled",
    "irl_submit_report", "irl_update_profile",
  ], "the isolated DB has five distinct PostgreSQL procedures");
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
  let interestId, secondInterestId, server, base;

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
    secondInterestId = (await prisma.interest.create({ data: {
      interestName: `Quest second ${suffix}`, createdByStudentId: achiever.userId, isCustom: true,
    } })).interestId;
    const outingData = {
      description: "Quest test outing", venueId: venue.venueId, interestId,
      startAt: new Date(Date.now() - 172_800_000), endAt: new Date(Date.now() - 86_400_000),
      capacity: 5, status: "completed",
    };
    const hosted = await prisma.outing.create({ data: {
      ...outingData, title: `Hosted ${suffix}`, hostStudentId: achiever.userId,
    } });
    // Outside the quest window: must not raise progress for new quests.
    const oldHosted = await prisma.outing.create({ data: {
      ...outingData, title: `Old hosted ${suffix}`, hostStudentId: achiever.userId,
      startAt: new Date(Date.now() - 8_812_800_000), endAt: new Date(Date.now() - 8_726_400_000),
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
    const explored = await prisma.outing.create({ data: {
      ...outingData, title: `Explored ${suffix}`, hostStudentId: racer.userId,
      interestId: secondInterestId,
    } });
    outingIds.push(
      hosted.outingId, oldHosted.outingId, guest1.outingId, guest2.outingId,
      open.outingId, explored.outingId,
    );
    for (const [outing, attendanceStatus] of [
      [guest1, "attended"], [guest2, "attended"], [explored, "attended"], [open, "attended"],
    ]) {
      await prisma.participation.create({ data: {
        studentId: achiever.userId, outingId: outing.outingId,
        joinStatus: "accepted", attendanceStatus,
      } });
    }

    // Social records are authored inside the quest window so the new quest
    // types have real derived progress to count.
    await prisma.review.createMany({ data: [
      { studentId: achiever.userId, outingId: guest1.outingId, rating: 5, createdAt: new Date(Date.now() - 86_400_000) },
      { studentId: achiever.userId, outingId: guest2.outingId, rating: 4, createdAt: new Date(Date.now() - 43_200_000) },
    ] });
    const memory = await prisma.memory.create({ data: {
      studentId: achiever.userId, outingId: guest1.outingId, note: "Quest memory",
      createdAt: new Date(Date.now() - 43_200_000),
    } });
    await prisma.memoryComment.create({ data: {
      studentId: achiever.userId, memoryId: memory.memoryId, content: "Quest comment",
      createdAt: new Date(Date.now() - 21_600_000),
    } });
    await prisma.memory.create({ data: {
      studentId: achiever.userId, outingId: guest1.outingId, note: "Second post, same outing",
      createdAt: new Date(Date.now() - 18_000_000),
    } });
    await prisma.memoryComment.create({ data: {
      studentId: achiever.userId, memoryId: memory.memoryId, content: "Second comment, same Memory",
      createdAt: new Date(Date.now() - 12_000_000),
    } });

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
      startAt: new Date(Date.now() - 259_200_000).toISOString(),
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
      targetValue: 4, rewardPoints: 7,
    });
    assert.equal(unfinishedResponse.status, 201);
    const unfinishedQuest = await unfinishedResponse.json();
    questIds.push(Number(unfinishedQuest.id));

    const questsToCreate = [
      { questName: `Review quest ${suffix}`, questType: "reviews_written", targetValue: 2, rewardPoints: 15, badgeId: Number(badge.id) },
      { questName: `Memory quest ${suffix}`, questType: "memories_shared", targetValue: 1, rewardPoints: 10 },
      { questName: `Comment quest ${suffix}`, questType: "comments_written", targetValue: 1, rewardPoints: 5 },
      { questName: `Explore quest ${suffix}`, questType: "interests_explored", targetValue: 2, rewardPoints: 20 },
      { questName: `Distinct Memory quest ${suffix}`, questType: "memories_shared", targetValue: 2, rewardPoints: 3 },
      { questName: `Distinct comments quest ${suffix}`, questType: "comments_written", targetValue: 2, rewardPoints: 3 },
    ];
    const typedQuests = {};
    for (const definition of questsToCreate) {
      const created = await send(adminCookie, "/api/admin/quests", "POST", { ...window, ...definition });
      assert.equal(created.status, 201, `${definition.questType} should be accepted`);
      const createdQuest = await created.json();
      if (!typedQuests[definition.questType]) typedQuests[definition.questType] = createdQuest;
      questIds.push(Number(createdQuest.id));
    }

    const expiredResponse = await send(adminCookie, "/api/admin/quests", "POST", {
      questName: `Expired quest ${suffix}`, questType: "outings_attended", targetValue: 1, rewardPoints: 3,
      startAt: new Date(Date.now() - 864_000_000).toISOString(),
      endAt: new Date(Date.now() - 3_600_000).toISOString(),
    });
    assert.equal(expiredResponse.status, 201);
    const expiredQuest = await expiredResponse.json();
    questIds.push(Number(expiredQuest.id));

    const list = await (await send(achieverCookie, "/api/quests")).json();
    const hostView = list.quests.find((quest) => quest.id === hostQuest.id);
    const attendView = list.quests.find((quest) => quest.id === attendQuest.id);
    const unfinishedView = list.quests.find((quest) => quest.id === unfinishedQuest.id);
    const reviewView = list.quests.find((quest) => quest.id === typedQuests.reviews_written.id);
    const memoryView = list.quests.find((quest) => quest.id === typedQuests.memories_shared.id);
    const commentView = list.quests.find((quest) => quest.id === typedQuests.comments_written.id);
    const exploreView = list.quests.find((quest) => quest.id === typedQuests.interests_explored.id);
    const expiredView = list.quests.find((quest) => quest.id === expiredQuest.id);
    assert.equal(hostView.progress, 1, "an outing outside the window must not count");
    assert.equal(hostView.canComplete, true);
    assert.equal(attendView.progress, 3, "only completed outings inside the window count");
    assert.equal(attendView.canComplete, true);
    assert.equal(unfinishedView.progress, 3);
    assert.equal(unfinishedView.canComplete, false);
    assert.equal(reviewView.progress, 2);
    assert.equal(memoryView.progress, 1);
    assert.equal(commentView.progress, 1);
    assert.equal(exploreView.progress, 2, "two distinct attended interests");
    for (const type of ["memories_shared", "comments_written"]) {
      const duplicateQuest = list.quests.find((quest) =>
        quest.name === `Distinct ${type === "memories_shared" ? "Memory" : "comments"} quest ${suffix}`);
      assert.equal(duplicateQuest.progress, 1, `repeated ${type} on one target must not count twice`);
      assert.equal(duplicateQuest.canComplete, false);
      assert.equal((await send(achieverCookie, `/api/quests/${duplicateQuest.id}/complete`, "POST")).status, 409);
    }
    assert.equal(expiredView.state, "ended");
    assert.equal(expiredView.canComplete, false);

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

    for (const type of ["reviews_written", "memories_shared", "comments_written", "interests_explored"]) {
      const quest = typedQuests[type];
      assert.equal((await send(achieverCookie, `/api/quests/${quest.id}/complete`, "POST")).status, 201);
    }
    assert.equal((await send(achieverCookie, `/api/quests/${expiredQuest.id}/complete`, "POST")).status, 409);

    const afterAwards = await (await send(achieverCookie, "/api/quests")).json();
    assert.equal(afterAwards.summary.totalPoints, 65);
    assert.equal(afterAwards.summary.completedQuests, 6);
    assert.equal(afterAwards.summary.badges, 1, "two quests awarded the same badge");
    assert.equal(afterAwards.summary.level, 1);
    assert.equal(afterAwards.summary.pointsToNextLevel, 35);
    assert.equal(typeof afterAwards.summary.rank, "number");

    const earned = await (await send(achieverCookie, "/api/quests/badges")).json();
    const hostBadgeEntries = earned.badges.filter((entry) => entry.name === `Host badge ${suffix}`);
    assert.equal(hostBadgeEntries.length, 1, "the badge wall dedupes the same badge");
    assert.equal(hostBadgeEntries[0].tier, "bronze");

    const adminList = await (await send(adminCookie, "/api/admin/quests")).json();
    assert.equal(adminList.quests.find((quest) => quest.id === hostQuest.id).completionCount, 1);
    assert.equal(adminList.quests.find((quest) => quest.id === expiredQuest.id).state, "ended");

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

    const leaderboardResponse = await (await send(achieverCookie, "/api/quests/leaderboard")).json();
    const achieverRow = leaderboardResponse.leaderboard.find(
      (row) => row.student.id === String(achiever.userId),
    );
    assert.equal(leaderboardResponse.me.points, 65);
    assert.equal(leaderboardResponse.me.badges, 1);
    assert.equal(leaderboardResponse.me.level, 1);
    if (achieverRow) {
      assert.equal(achieverRow.rank, leaderboardResponse.me.rank);
    } else {
      assert.ok(leaderboardResponse.me.rank > 20, "rank must still be visible beyond the top 20");
    }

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
    if (userIds.length) {
      await prisma.memoryReaction.deleteMany({ where: { studentId: { in: userIds } } });
      await prisma.memoryComment.deleteMany({ where: { studentId: { in: userIds } } });
      await prisma.memory.deleteMany({ where: { studentId: { in: userIds } } });
      await prisma.review.deleteMany({ where: { studentId: { in: userIds } } });
    }
    if (outingIds.length) {
      await prisma.participation.deleteMany({ where: { outingId: { in: outingIds } } });
      await prisma.outing.deleteMany({ where: { outingId: { in: outingIds } } });
    }
    if (interestId) await prisma.interest.delete({ where: { interestId } });
    if (secondInterestId) await prisma.interest.delete({ where: { interestId: secondInterestId } });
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
