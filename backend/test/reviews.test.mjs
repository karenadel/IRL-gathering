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
  throw new Error("Reviews test requires a distinct, explicitly isolated test database");
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_MAIL_TRANSPORT = "memory";

const { app } = await import("../dist/src/app.js");
const { prisma } = await import("../dist/src/config/prisma.js");
const { openApiDocument } = await import("../dist/src/openapi.js");

test("completed-outing review eligibility, duplicates, visibility and deleted-author masking", async () => {
  const path = openApiDocument.paths["/api/outings/{outingId}/reviews"];
  assert.ok(path.get && path.post);
  const itemPath = openApiDocument.paths["/api/outings/{outingId}/reviews/{reviewId}"];
  assert.ok(itemPath && itemPath.patch && itemPath.delete);
  assert.ok(openApiDocument.paths["/api/outings/reviews/notifications"]?.get);
  assert.match(path.get.description, /Deleted account/);
  const suffix = `${Date.now()}-${process.pid}`;
  const password = "Test-only passphrase!42";
  const hash = await bcrypt.hash(password, 4);
  const users = [];
  let interestId, outingId, server;
  try {
    const venue = await prisma.venue.findFirst({ select: { venueId: true } });
    assert.ok(venue, "isolated database needs a seeded venue");
    async function student(label) {
      const user = await prisma.$transaction(async (tx) => {
        const account = await tx.user.create({ data: {
          email: `review.${label}.${suffix}@eng-st.cu.edu.eg`, fullName: `Review ${label}`,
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
    const secondAttendee = await student("second");
    const noShow = await student("noshow");
    const outsider = await student("outsider");
    const interest = await prisma.interest.create({ data: {
      interestName: `Review ${suffix}`, createdByStudentId: host.userId, isCustom: true,
    } });
    interestId = interest.interestId;
    const outing = await prisma.outing.create({ data: {
      title: `Review outing ${suffix}`, description: "Completed outing",
      hostStudentId: host.userId, venueId: venue.venueId, interestId,
      startAt: new Date(Date.now() - 172_800_000), endAt: new Date(Date.now() + 86_400_000),
      capacity: 5, status: "open",
    } });
    outingId = outing.outingId;
    for (const [user, attendanceStatus] of [[attended, "attended"], [secondAttendee, "attended"], [noShow, "no_show"]]) {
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
    const [hostCookie, attendedCookie, secondCookie, noShowCookie, outsiderCookie] =
      await Promise.all([host, attended, secondAttendee, noShow, outsider].map(login));
    const send = (cookie, method = "GET", body) => fetch(`${base}/api/outings/${outingId}/reviews`, {
      method,
      headers: { Cookie: cookie, Origin: base, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const sendReview = (cookie, reviewId, method = "GET", body, outing = outingId) =>
      fetch(`${base}/api/outings/${outing}/reviews/${reviewId}`, {
        method,
        headers: { Cookie: cookie, Origin: base, ...(body ? { "Content-Type": "application/json" } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    assert.equal((await send(attendedCookie, "POST", { rating: 5 })).status, 409);
    await prisma.outing.update({ where: { outingId }, data: { endAt: new Date(Date.now() - 86_400_000) } });
    assert.equal((await (await send(attendedCookie)).json()).canReview, true);
    assert.equal((await (await send(hostCookie)).json()).canReview, false);
    assert.equal((await send(noShowCookie, "POST", { rating: 4 })).status, 403);
    assert.equal((await send(outsiderCookie, "POST", { rating: 4 })).status, 403);
    assert.equal((await send(hostCookie, "POST", { rating: 0 })).status, 400);
    assert.equal((await send(hostCookie, "POST", { rating: 4, comment: " Great " })).status, 403);
    assert.equal((await send(attendedCookie, "POST", { rating: 4, comment: " Great " })).status, 201);
    assert.equal((await (await send(attendedCookie)).json()).canReview, false);
    const hostAlerts = await (await fetch(`${base}/api/outings/reviews/notifications`, { headers: { Cookie: hostCookie } })).json();
    assert.equal(hostAlerts.notifications.length, 1);
    assert.equal(hostAlerts.notifications[0].kind, "outing_review");
    assert.equal(hostAlerts.notifications[0].href, `/student/outings/${outingId}#reviews`);
    const outsiderAlerts = await (await fetch(`${base}/api/outings/reviews/notifications`, { headers: { Cookie: outsiderCookie } })).json();
    assert.equal(outsiderAlerts.notifications.length, 0);
    const attempts = await Promise.all([send(secondCookie, "POST", { rating: 5 }), send(secondCookie, "POST", { rating: 5 })]);
    assert.deepEqual(attempts.map((result) => result.status).sort(), [201, 409]);
    assert.equal((await send(attendedCookie, "POST", { rating: 3 })).status, 409);
    const beforeEdit = await (await send(outsiderCookie)).json();
    const hostReview = beforeEdit.reviews.find((item) => item.rating === 4);
    assert.ok(hostReview, "attendee review should be listed");
    const forbiddenEdit = await sendReview(outsiderCookie, hostReview.id, "PATCH", { rating: 2, comment: "Hijack" });
    assert.equal(forbiddenEdit.status, 403);
    assert.equal((await forbiddenEdit.json()).error.code, "REVIEW_FORBIDDEN");
    const forbiddenDelete = await sendReview(outsiderCookie, hostReview.id, "DELETE");
    assert.equal(forbiddenDelete.status, 403);
    assert.equal((await forbiddenDelete.json()).error.code, "REVIEW_FORBIDDEN");
    for (const invalid of [{ rating: 9 }, { rating: 4, comment: 3 }, { rating: 4, extra: true }]) {
      assert.equal((await sendReview(hostCookie, hostReview.id, "PATCH", invalid)).status, 400);
    }
    assert.equal((await sendReview(attendedCookie, "not-an-id", "PATCH", { rating: 4 })).status, 400);
    assert.equal((await sendReview(attendedCookie, "999999999", "DELETE")).status, 404);
    const edited = await sendReview(attendedCookie, hostReview.id, "PATCH", { rating: 2, comment: "  Updated  " });
    assert.equal(edited.status, 200);
    const editedBody = await edited.json();
    assert.equal(editedBody.id, hostReview.id);
    assert.equal(editedBody.rating, 2);
    assert.equal(editedBody.comment, "Updated");
    assert.equal(editedBody.author.id, String(attended.userId));
    const wrongOutingEdit = await sendReview(attendedCookie, hostReview.id, "PATCH", { rating: 2 }, 999999999);
    assert.equal(wrongOutingEdit.status, 404);
    assert.equal((await wrongOutingEdit.json()).error.code, "REVIEW_NOT_FOUND");
    const editedList = await (await send(outsiderCookie)).json();
    assert.equal(editedList.reviews.find((item) => item.id === hostReview.id).rating, 2);
    assert.equal(editedList.reviews.find((item) => item.id === hostReview.id).comment, "Updated");
    assert.equal((await sendReview(attendedCookie, hostReview.id, "DELETE")).status, 204);
    assert.equal((await sendReview(attendedCookie, hostReview.id, "DELETE")).status, 404);
    assert.equal((await sendReview(attendedCookie, hostReview.id, "PATCH", { rating: 4 })).status, 404);
    await prisma.user.update({ where: { userId: secondAttendee.userId }, data: { accountState: "deactivated", deletedAt: new Date(), deletedByAdminId: (await prisma.administrator.findFirst({ where: { isAbsolute: true }, select: { userId: true } })).userId } });
    const list = await (await send(outsiderCookie)).json();
    assert.equal(list.reviews.length, 1);
    assert.deepEqual(list.reviews.find((item) => item.rating === 5).author, { id: null, fullName: "Deleted account" });
    await prisma.userBlock.create({ data: { blockingUserId: host.userId, blockedUserId: outsider.userId } });
    assert.equal((await send(outsiderCookie)).status, 404);
    assert.equal((await send(outsiderCookie, "POST", { rating: 5 })).status, 404);
    await prisma.user.update({ where: { userId: host.userId }, data: {
      accountState: "deactivated", deletedAt: new Date(),
      deletedByAdminId: (await prisma.administrator.findFirst({ where: { isAbsolute: true }, select: { userId: true } })).userId,
    } });
    assert.equal((await send(noShowCookie)).status, 404);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (outingId) {
      await prisma.review.deleteMany({ where: { outingId } });
      await prisma.participation.deleteMany({ where: { outingId } });
      await prisma.outing.delete({ where: { outingId } });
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
