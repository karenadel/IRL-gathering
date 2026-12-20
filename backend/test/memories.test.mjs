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
  throw new Error("Memories test requires a distinct, explicitly isolated test database");
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_MAIL_TRANSPORT = "memory";

const { app } = await import("../dist/src/app.js");
const { prisma } = await import("../dist/src/config/prisma.js");
const { openApiDocument } = await import("../dist/src/openapi.js");

test("Memory eligibility, comments/reactions, parent visibility and deleted identity", async () => {
  const paths = openApiDocument.paths;
  assert.ok(paths["/api/outings/{outingId}/memories"].get && paths["/api/outings/{outingId}/memories"].post);
  assert.ok(paths["/api/outings/{outingId}/memories/{memoryId}"].patch);
  assert.ok(paths["/api/outings/{outingId}/memories/{memoryId}/comments"].post);
  assert.ok(paths["/api/outings/{outingId}/memories/{memoryId}/reaction"].put);
  assert.ok(paths["/api/outings/{outingId}/memories/{memoryId}"].delete);
  assert.ok(paths["/api/outings/{outingId}/memories/{memoryId}/comments/{commentId}"].delete);
  assert.ok(paths["/api/outings/{outingId}/memories/{memoryId}/comments/{commentId}"].patch);
  const suffix = `${Date.now()}-${process.pid}`;
  const password = "Test-only passphrase!42";
  const hash = await bcrypt.hash(password, 4);
  const users = [];
  let interestId, outingId, secondOutingId, server;
  try {
    const venue = await prisma.venue.findFirst({ select: { venueId: true } });
    assert.ok(venue, "isolated DB needs seeded venue");
    async function student(label) {
      const user = await prisma.$transaction(async (tx) => {
        const account = await tx.user.create({ data: {
          email: `memory.${label}.${suffix}@eng-st.cu.edu.eg`, fullName: `Memory ${label}`,
          role: "student", passwordHash: hash, gender: "female",
          contact: "+201000000093", emailVerifiedAt: new Date(),
        } });
        await tx.student.create({ data: { userId: account.userId, academicYear: 2, onboardingCompletedAt: new Date() } });
        return account;
      });
      users.push(user.userId);
      return user;
    }
    const host = await student("host");
    const attended = await student("attended");
    const noShow = await student("noshow");
    const outsider = await student("outsider");
    const interest = await prisma.interest.create({ data: {
      interestName: `Memory ${suffix}`, createdByStudentId: host.userId, isCustom: true,
    } });
    interestId = interest.interestId;
    const data = {
      title: `Memory outing ${suffix}`, description: "Completed outing",
      hostStudentId: host.userId, venueId: venue.venueId, interestId,
      startAt: new Date(Date.now() - 172_800_000), endAt: new Date(Date.now() + 86_400_000),
      capacity: 5, status: "open",
    };
    outingId = (await prisma.outing.create({ data })).outingId;
    secondOutingId = (await prisma.outing.create({ data: { ...data, title: `Second ${suffix}`, endAt: new Date(Date.now() - 86_400_000), status: "completed" } })).outingId;
    for (const [user, attendanceStatus] of [[attended, "attended"], [noShow, "no_show"]]) {
      await prisma.participation.create({ data: {
        studentId: user.userId, outingId, joinStatus: "accepted", attendanceStatus,
      } });
    }
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    async function login(user) {
      const result = await fetch(`${base}/api/auth/login`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, password }),
      });
      assert.equal(result.status, 200);
      return result.headers.get("set-cookie").split(";")[0];
    }
    const [hostCookie, attendedCookie, noShowCookie, outsiderCookie] =
      await Promise.all([host, attended, noShow, outsider].map(login));
    const send = (cookie, path = `/${outingId}/memories`, method = "GET", body) =>
      fetch(`${base}/api/outings${path}`, {
        method, headers: { Cookie: cookie, Origin: base, ...(body ? { "Content-Type": "application/json" } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    assert.equal((await fetch(`${base}/api/outings/${outingId}/memories`)).status, 401);
    assert.equal((await send(hostCookie, undefined, "POST", { note: "Early" })).status, 409);
    await prisma.outing.update({ where: { outingId }, data: { endAt: new Date(Date.now() - 86_400_000) } });
    for (const cookie of [noShowCookie, outsiderCookie]) {
      assert.equal((await send(cookie, undefined, "POST", { note: "No" })).status, 403);
    }
    for (const input of [{}, { note: "  " }, { photoUrl: "http://example.com/photo" }, { note: 3 }]) {
      assert.equal((await send(hostCookie, undefined, "POST", input)).status, 400);
    }
    const created = await send(attendedCookie, undefined, "POST", { note: "  Good day  ", photoUrl: "https://example.com/photo.jpg" });
    assert.equal(created.status, 201);
    const row = await created.json();
    assert.equal(row.note, "Good day");
    assert.equal(row.hasReacted, false);
    assert.equal((await send(hostCookie, undefined, "POST", { photoUrl: "https://example.com/one.jpg" })).status, 201);
    const nested = `/${outingId}/memories/${row.id}`;
    const ownComment = await (await send(hostCookie, `${nested}/comments`, "POST", { content: "Mine" })).json();
    const commentPath = `${nested}/comments/${ownComment.id}`;
    assert.equal((await send(outsiderCookie, commentPath, "PATCH", { content: "Not mine" })).status, 403);
    assert.equal((await send(hostCookie, `/${secondOutingId}/memories/${row.id}/comments/${ownComment.id}`, "PATCH", { content: "Wrong" })).status, 404);
    assert.equal((await send(hostCookie, commentPath, "PATCH", { content: " " })).status, 400);
    assert.equal((await send(hostCookie, commentPath, "PATCH", { content: "x".repeat(2001) })).status, 400);
    const editedComment = await send(hostCookie, commentPath, "PATCH", { content: "  Updated  " });
    assert.equal(editedComment.status, 200);
    assert.equal((await editedComment.json()).content, "Updated");
    assert.equal((await send(hostCookie, commentPath, "PATCH", { content: "Updated again" })).status, 200);
    assert.equal((await send(outsiderCookie, `${nested}/comments/${ownComment.id}`, "DELETE")).status, 403);
    assert.equal((await send(hostCookie, `/${secondOutingId}/memories/${row.id}/comments/${ownComment.id}`, "DELETE")).status, 404);
    assert.equal((await send(hostCookie, `${nested}/comments/${ownComment.id}`, "DELETE")).status, 204);
    assert.equal((await send(hostCookie, `${nested}/comments/${ownComment.id}`, "DELETE")).status, 404);
    const commentResponse = await send(outsiderCookie, `${nested}/comments`, "POST", { content: "  Nice!  " });
    assert.equal(commentResponse.status, 201);
    assert.equal((await send(outsiderCookie, `${nested}/comments`, "POST", { content: "  " })).status, 400);
    assert.equal((await send(outsiderCookie, `/${secondOutingId}/memories/${row.id}/comments`, "POST", { content: "Wrong" })).status, 404);
    assert.equal((await send(outsiderCookie, `/${secondOutingId}/memories/${row.id}/reaction`, "PUT")).status, 404);
    assert.equal((await send(outsiderCookie, `${nested}/reaction`, "PUT")).status, 200);
    assert.equal((await send(outsiderCookie, `${nested}/reaction`, "PUT")).status, 200);
    assert.equal((await prisma.memoryReaction.count({ where: { memoryId: Number(row.id) } })), 1);
    const reload = await (await send(outsiderCookie)).json();
    assert.equal(reload.memories.find(m => m.id === row.id).hasReacted, true);
    const differentViewer = await (await send(hostCookie)).json();
    assert.equal(differentViewer.memories.find(m => m.id === row.id).hasReacted, false);
    const forbiddenEdit = await send(hostCookie, nested, "PATCH", { note: "Not mine" });
    assert.equal(forbiddenEdit.status, 403);
    assert.equal((await forbiddenEdit.json()).error.code, "MEMORY_EDIT_FORBIDDEN");
    const wrongOutingEdit = await send(attendedCookie, `/${secondOutingId}/memories/${row.id}`, "PATCH", { note: "Wrong" });
    assert.equal(wrongOutingEdit.status, 404);
    assert.equal((await wrongOutingEdit.json()).error.code, "MEMORY_NOT_FOUND");
    assert.equal((await send(attendedCookie, `/${outingId}/memories/999999999`, "PATCH", { note: "Gone" })).status, 404);
    assert.equal((await send(attendedCookie, `/${outingId}/memories/not-an-id`, "PATCH", { note: "Bad" })).status, 400);
    for (const invalid of [{}, { note: "  " }, { note: null, photoUrl: null }, { note: 3 }, { photoUrl: "http://example.com/x.jpg" }, { note: "X", extra: true }]) {
      assert.equal((await send(attendedCookie, nested, "PATCH", invalid)).status, 400, JSON.stringify(invalid));
    }
    const editedResponse = await send(attendedCookie, nested, "PATCH", { note: "  Edited memory  ", photoUrl: "https://example.com/edited.jpg" });
    assert.equal(editedResponse.status, 200);
    const editedRow = await editedResponse.json();
    assert.equal(editedRow.id, row.id);
    assert.equal(editedRow.note, "Edited memory");
    assert.equal(editedRow.photoUrl, "https://example.com/edited.jpg");
    assert.equal(editedRow.author.id, String(attended.userId));
    assert.equal(editedRow.hasReacted, false, "viewer-specific reaction flag is returned for the editor");
    const photoOnly = await send(attendedCookie, nested, "PATCH", { note: null, photoUrl: "https://example.com/only.jpg" });
    assert.equal(photoOnly.status, 200);
    const photoOnlyRow = await photoOnly.json();
    assert.equal(photoOnlyRow.note, null);
    assert.equal(photoOnlyRow.photoUrl, "https://example.com/only.jpg");
    const noteOnly = await send(attendedCookie, nested, "PATCH", { note: "  Restored note  " });
    assert.equal(noteOnly.status, 200);
    const noteOnlyRow = await noteOnly.json();
    assert.equal(noteOnlyRow.note, "Restored note");
    assert.equal(noteOnlyRow.photoUrl, null);
    const editedList = await (await send(outsiderCookie)).json();
    assert.equal(editedList.memories.find(m => m.id === row.id).note, "Restored note");
    const notifications = async cookie => {
      const response = await send(cookie, "/memories/notifications");
      assert.equal(response.status, 200);
      return (await response.json()).notifications;
    };
    const events = await notifications(attendedCookie);
    assert.equal(events.length, 2);
    assert.deepEqual(new Set(events.map(event => event.kind)), new Set(["memory_comment", "memory_love"]));
    assert.ok(events.every(event => event.href === `/student/outings/${outingId}#memory-${row.id}`));
    assert.equal((await notifications(noShowCookie)).length, 0, "Only the memory owner receives interactions");
    await send(attendedCookie, `${nested}/reaction`, "PUT");
    assert.equal((await notifications(attendedCookie)).length, 2, "No notification for self-love");
    await send(attendedCookie, `${nested}/reaction`, "DELETE");
    await prisma.userBlock.create({ data: { blockingUserId: outsider.userId, blockedUserId: attended.userId } });
    assert.equal((await notifications(attendedCookie)).length, 0, "Mutual block hides actors");
    await prisma.userBlock.deleteMany({ where: { blockingUserId: outsider.userId, blockedUserId: attended.userId } });
    await prisma.userBlock.create({ data: { blockingUserId: host.userId, blockedUserId: attended.userId } });
    assert.equal((await notifications(attendedCookie)).length, 0, "Inaccessible outings hide activity");
    await prisma.userBlock.deleteMany({ where: { blockingUserId: host.userId, blockedUserId: attended.userId } });
    await send(outsiderCookie, `${nested}/reaction`, "DELETE");
    assert.equal((await notifications(attendedCookie)).length, 1, "Removed love disappears");
    const unliked = await (await send(outsiderCookie)).json();
    assert.equal(unliked.memories.find(m => m.id === row.id).hasReacted, false);
    await send(outsiderCookie, `${nested}/reaction`, "PUT");
    assert.equal((await send(hostCookie, `${nested}/reaction`, "PUT")).status, 200);
    assert.equal((await send(hostCookie, `${nested}/reaction`, "DELETE")).status, 200);
    const disposable = await (await send(hostCookie, undefined, "POST", { note: "To be removed" })).json();
    const disposablePath = `/${outingId}/memories/${disposable.id}`;
    assert.equal((await send(outsiderCookie, `${disposablePath}/comments`, "POST", { content: "Dependent" })).status, 201);
    assert.equal((await send(outsiderCookie, `${disposablePath}/reaction`, "PUT")).status, 200);
    assert.equal((await send(outsiderCookie, disposablePath, "DELETE")).status, 403);
    assert.equal((await send(hostCookie, `/${secondOutingId}/memories/${disposable.id}`, "DELETE")).status, 404);
    assert.equal((await send(hostCookie, disposablePath, "DELETE")).status, 204);
    assert.equal((await send(hostCookie, disposablePath, "DELETE")).status, 404);
    assert.equal((await prisma.memoryComment.count({ where: { memoryId: Number(disposable.id) } })), 0);
    assert.equal((await prisma.memoryReaction.count({ where: { memoryId: Number(disposable.id) } })), 0);
    const admin = await prisma.administrator.findFirst({ where: { isAbsolute: true }, select: { userId: true } });
    assert.ok(admin, "isolated DB needs absolute admin to mark deleted accounts");
    await prisma.user.update({ where: { userId: attended.userId }, data: {
      accountState: "deactivated", deletedAt: new Date(), deletedByAdminId: admin.userId,
    } });
    await prisma.user.update({ where: { userId: outsider.userId }, data: {
      accountState: "deactivated", deletedAt: new Date(), deletedByAdminId: admin.userId,
    } });
    const list = await (await send(noShowCookie)).json();
    assert.equal(list.memories.length, 2);
    assert.deepEqual(list.memories.find((m) => m.id === row.id).author, { id: null, fullName: "Deleted account" });
    assert.deepEqual(list.memories.find((m) => m.id === row.id).comments[0].author, { id: null, fullName: "Deleted account" });
    assert.equal(list.memories.find((m) => m.id === row.id).reactionCount, 1);
    await prisma.userBlock.create({ data: { blockingUserId: host.userId, blockedUserId: noShow.userId } });
    assert.equal((await send(noShowCookie)).status, 404);
    assert.equal((await send(noShowCookie, `${nested}/reaction`, "PUT")).status, 404);
    await prisma.userBlock.deleteMany({ where: { blockingUserId: host.userId, blockedUserId: noShow.userId } });
    await prisma.user.update({ where: { userId: host.userId }, data: {
      accountState: "deactivated", deletedAt: new Date(), deletedByAdminId: admin.userId,
    } });
    assert.equal((await send(noShowCookie)).status, 404);
    assert.equal((await send(noShowCookie, `${nested}/comments`, "POST", { content: "Hidden" })).status, 404);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (outingId) {
      await prisma.memoryComment.deleteMany({ where: { memory: { outingId: { in: [outingId, secondOutingId] } } } });
      await prisma.memoryReaction.deleteMany({ where: { memory: { outingId: { in: [outingId, secondOutingId] } } } });
      await prisma.memory.deleteMany({ where: { outingId: { in: [outingId, secondOutingId] } } });
      await prisma.participation.deleteMany({ where: { outingId } });
      await prisma.outing.deleteMany({ where: { outingId: { in: [outingId, secondOutingId] } } });
    }
    if (interestId) await prisma.interest.delete({ where: { interestId } });
    if (users.length) await prisma.$transaction(async (tx) => {
      await tx.userBlock.deleteMany({ where: { OR: [{ blockingUserId: { in: users } }, { blockedUserId: { in: users } }] } });
      await tx.session.deleteMany({ where: { userId: { in: users } } });
      await tx.student.deleteMany({ where: { userId: { in: users } } });
      await tx.user.deleteMany({ where: { userId: { in: users } } });
    });
    await prisma.$disconnect();
  }
});
