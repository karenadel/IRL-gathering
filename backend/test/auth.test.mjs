import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import bcrypt from "bcryptjs";
import "dotenv/config";

// This suite writes accounts and auth records. Never use the configured
// development/production URL implicitly.
if (
  !process.env.TEST_DATABASE_URL ||
  process.env.TEST_DATABASE_URL === process.env.DATABASE_URL ||
  process.env.TEST_DATABASE_ISOLATED !== "yes"
) {
  throw new Error("Auth tests require a distinct TEST_DATABASE_URL and TEST_DATABASE_ISOLATED=yes");
}
const databaseIdentity = (connectionString) => {
  const parsed = new URL(connectionString);
  return `${parsed.hostname.replace(/-pooler(?=\.)/, "")}${parsed.pathname}${parsed.searchParams.get("schema") ?? "public"}`;
};
if (databaseIdentity(process.env.TEST_DATABASE_URL) === databaseIdentity(process.env.DATABASE_URL)) {
  throw new Error("TEST_DATABASE_URL must point to a different database, not just a pooled URL");
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_MAIL_TRANSPORT = "memory";

const { app } = await import("../dist/src/app.js");
const { prisma } = await import("../dist/src/config/prisma.js");
const { outbox } = await import("../dist/src/features/auth/mailer.js");

const run = Date.now().toString(36);
const password = "CorrectHorse!2345";
const newPassword = "CorrectHorse!6789";
const resetPassword = "CorrectHorse!9876";
const adminEmail = `admin.${run}@irlg.test`;
const studentEmail = `student.${run}@eng-st.cu.edu.eg`;
const organizerEmail = `organizer.${run}@irlg.test`;
const moderatorEmail = `moderator.${run}@irlg.test`;

const createdUserIds = [];
let server;
let baseUrl;
let adminUserId;

function url(path) {
  return new URL(path, baseUrl);
}

async function call(path, { method = "GET", body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;
  if (method !== "GET") headers.Origin = baseUrl;

  const response = await fetch(url(path), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });

  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  const setCookie = response.headers.get("set-cookie");
  const sessionCookie = setCookie ? setCookie.split(";")[0] : null;

  return { status: response.status, json, sessionCookie, setCookie };
}

function latestCode() {
  const message = outbox.at(-1);
  assert.ok(message, "expected an email in the test outbox");
  const match = message.text.match(/\b([0-9]{6})\b/);
  assert.ok(match, "expected a six-digit code in the email");
  return match[1];
}

async function register(path, body) {
  const result = await call(path, { method: "POST", body });
  if (result.json?.user?.id) createdUserIds.push(Number(result.json.user.id));
  return result;
}

async function verifyEmail(cookie) {
  const confirmed = await call("/api/auth/email-verifications/confirm", {
    method: "POST",
    body: { code: latestCode() },
    cookie,
  });
  assert.equal(confirmed.status, 200, JSON.stringify(confirmed.json));
  assert.equal(confirmed.json.user.emailVerified, true);
  return confirmed;
}

before(async () => {
  const passwordHash = await bcrypt.hash("AdminPass!2345", 4);
  const admin = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        fullName: "Test Administrator",
        email: adminEmail,
        passwordHash,
        gender: "female",
        contact: "+201000000096",
        role: "administrator",
        emailVerifiedAt: new Date(),
      },
    });
    await tx.administrator.create({ data: { userId: user.userId } });
    return user;
  });
  adminUserId = admin.userId;
  createdUserIds.push(adminUserId);

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));

  await prisma.$transaction(async (tx) => {
    await tx.organization.deleteMany({ where: { organizerId: { in: createdUserIds } } });
    await tx.studentInterest.deleteMany({ where: { studentId: { in: createdUserIds } } });
    await tx.emailVerification.deleteMany({ where: { userId: { in: createdUserIds } } });
    await tx.passwordReset.deleteMany({ where: { userId: { in: createdUserIds } } });
    await tx.session.deleteMany({ where: { userId: { in: createdUserIds } } });
    await tx.student.deleteMany({ where: { userId: { in: createdUserIds } } });
    await tx.organizer.deleteMany({ where: { userId: { in: createdUserIds } } });
    await tx.moderator.deleteMany({ where: { userId: { in: createdUserIds } } });
    await tx.administrator.deleteMany({ where: { userId: { in: createdUserIds } } });
    await tx.user.deleteMany({ where: { userId: { in: createdUserIds } } });
  });

  await prisma.$disconnect();
});

test("student signup rejects a non-faculty email", async () => {
  const result = await call("/api/auth/register/student", {
    method: "POST",
    body: {
      fullName: "Wrong Domain",
      email: `student.${run}@example.test`,
      password,
      academicYear: 2,
    },
  });

  assert.equal(result.status, 400);
  assert.equal(result.json.error.code, "VALIDATION_ERROR");
});

test("student signup, OTP verification and interest onboarding", async () => {
  const registered = await register("/api/auth/register/student", {
    fullName: "Test Student",
    email: studentEmail,
    password,
    academicYear: 3,
    gender: "female",
    contact: "+201000000099",
  });

  assert.equal(registered.status, 201, JSON.stringify(registered.json));
  assert.equal(registered.json.user.emailVerified, false);
  assert.equal(registered.json.user.onboardingComplete, false);
  assert.equal(registered.json.emailVerification.status, "sent");
  assert.ok(registered.sessionCookie);

  const cookie = registered.sessionCookie;
  const me = await call("/api/auth/me", { cookie });
  assert.equal(me.status, 200);
  assert.equal(me.json.user.email, studentEmail);

  const blocked = await call("/api/profile/me/interests", {
    method: "PUT",
    body: { interestIds: ["1"] },
    cookie,
  });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.json.error.code, "EMAIL_UNVERIFIED");

  const wrong = await call("/api/auth/email-verifications/confirm", {
    method: "POST",
    body: { code: latestCode() === "000000" ? "000001" : "000000" },
    cookie,
  });
  assert.equal(wrong.status, 400);
  assert.equal(wrong.json.error.code, "INVALID_OR_EXPIRED_CODE");

  await verifyEmail(cookie);

  const catalog = await call("/api/interests", { cookie });
  assert.equal(catalog.status, 200);
  assert.ok(catalog.json.interests.length >= 10);
  const interestIds = catalog.json.interests.slice(0, 2).map((interest) => interest.id);

  const onboarding = await call("/api/profile/me/interests", {
    method: "PUT",
    body: { interestIds },
    cookie,
  });
  assert.equal(onboarding.status, 200, JSON.stringify(onboarding.json));
  assert.equal(onboarding.json.onboardingComplete, true);

  const refreshed = await call("/api/auth/me", { cookie });
  assert.equal(refreshed.json.user.onboardingComplete, true);
});

test("duplicate signup is rejected", async () => {
  const duplicate = await call("/api/auth/register/student", {
    method: "POST",
    body: {
      fullName: "Test Student",
      email: studentEmail,
      password,
      academicYear: 3,
      gender: "female",
      contact: "+201000000099",
    },
  });

  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.json.error.code, "EMAIL_TAKEN");
});

test("logout revokes the session and login works again", async () => {
  const login = await call("/api/auth/login", {
    method: "POST",
    body: { email: studentEmail, password },
  });
  assert.equal(login.status, 200, JSON.stringify(login.json));

  const cookie = login.sessionCookie;
  const me = await call("/api/auth/me", { cookie });
  assert.equal(me.status, 200);

  const logout = await call("/api/auth/logout", { method: "POST", cookie });
  assert.equal(logout.status, 204);

  const afterLogout = await call("/api/auth/me", { cookie });
  assert.equal(afterLogout.status, 401);
});

test("wrong credentials do not leak account existence", async () => {
  const unknown = await call("/api/auth/login", {
    method: "POST",
    body: { email: `nobody.${run}@irlg.test`, password },
  });
  const wrongPassword = await call("/api/auth/login", {
    method: "POST",
    body: { email: studentEmail, password: "WrongPassword!234" },
  });

  assert.equal(unknown.status, 401);
  assert.equal(wrongPassword.status, 401);
  assert.equal(unknown.json.error.code, wrongPassword.json.error.code);
});

test("organizer verifies email before creating one organization profile", async () => {
  const registered = await register("/api/auth/register/organizer", {
    fullName: "Test Organizer",
    email: organizerEmail,
    password,
    gender: "male",
    contact: "+201000000098",
  });
  assert.equal(registered.status, 201, JSON.stringify(registered.json));

  const cookie = registered.sessionCookie;
  const beforeVerification = await call("/api/organizations/me", {
    method: "POST",
    body: { organizationName: "Test Org", organizationType: "Technology" },
    cookie,
  });
  assert.equal(beforeVerification.status, 403);
  assert.equal(beforeVerification.json.error.code, "EMAIL_UNVERIFIED");

  await verifyEmail(cookie);

  const created = await call("/api/organizations/me", {
    method: "POST",
    body: {
      organizationName: "Test Org",
      organizationType: "Technology",
      description: "A test organization",
    },
    cookie,
  });
  assert.equal(created.status, 201, JSON.stringify(created.json));

  const duplicate = await call("/api/organizations/me", {
    method: "POST",
    body: { organizationName: "Second Org", organizationType: "Arts" },
    cookie,
  });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.json.error.code, "ORGANIZATION_EXISTS");

  const me = await call("/api/auth/me", { cookie });
  assert.equal(me.json.user.onboardingComplete, true);
});

test("moderator request stays pending until an administrator decides", async () => {
  const registered = await register("/api/auth/register/moderator-request", {
    fullName: "Test Moderator",
    email: moderatorEmail,
    password,
    gender: "female",
    contact: "+201000000097",
  });
  assert.equal(registered.status, 201, JSON.stringify(registered.json));
  assert.equal(registered.json.user.moderatorApprovalStatus, "pending");

  const cookie = registered.sessionCookie;
  await verifyEmail(cookie);

  const forbidden = await call("/api/admin/moderator-requests", { cookie });
  assert.equal(forbidden.status, 403);

  const adminLogin = await call("/api/auth/login", {
    method: "POST",
    body: { email: adminEmail, password: "AdminPass!2345" },
  });
  assert.equal(adminLogin.status, 200, JSON.stringify(adminLogin.json));
  const adminCookie = adminLogin.sessionCookie;

  const queue = await call("/api/admin/moderator-requests?status=pending", {
    cookie: adminCookie,
  });
  assert.equal(queue.status, 200);
  const request = queue.json.requests.find((item) => item.email === moderatorEmail);
  assert.ok(request, "moderator request should be in the pending queue");

  const approved = await call(`/api/admin/moderator-requests/${request.userId}/decision`, {
    method: "POST",
    body: { decision: "approved", reason: "Verified by test" },
    cookie: adminCookie,
  });
  assert.equal(approved.status, 200, JSON.stringify(approved.json));

  const twice = await call(`/api/admin/moderator-requests/${request.userId}/decision`, {
    method: "POST",
    body: { decision: "rejected" },
    cookie: adminCookie,
  });
  assert.equal(twice.status, 409);
  assert.equal(twice.json.error.code, "ALREADY_DECIDED");

  const moderatorLogin = await call("/api/auth/login", {
    method: "POST",
    body: { email: moderatorEmail, password },
  });
  assert.equal(moderatorLogin.json.user.moderatorApprovalStatus, "approved");
});

test("users can read and edit only their own validated profile fields", async () => {
  const procedure = await prisma.$queryRaw`
    SELECT prokind::text AS kind FROM pg_proc WHERE proname = 'irl_update_profile'
  `;
  assert.deepEqual(procedure.map((row) => row.kind), ["p"]);

  const login = await call("/api/auth/login", {
    method: "POST",
    body: { email: studentEmail, password },
  });
  assert.equal(login.status, 200, JSON.stringify(login.json));

  const unauthenticated = await call("/api/profile/me");
  assert.equal(unauthenticated.status, 401);

  const profile = await call("/api/profile/me", { cookie: login.sessionCookie });
  assert.equal(profile.status, 200, JSON.stringify(profile.json));
  assert.equal(profile.json.profile.contact, "+201000000099");

  const protectedField = await call("/api/profile/me", {
    method: "PATCH",
    body: { userId: adminUserId, fullName: "Not The Admin" },
    cookie: login.sessionCookie,
  });
  assert.equal(protectedField.status, 400);

  const invalid = await call("/api/profile/me", {
    method: "PATCH",
    body: { gender: "invalid" },
    cookie: login.sessionCookie,
  });
  assert.equal(invalid.status, 400);

  const updated = await call("/api/profile/me", {
    method: "PATCH",
    body: {
      fullName: "Updated Student",
      contact: "+201000000088",
      academicYear: 4,
    },
    cookie: login.sessionCookie,
  });
  assert.equal(updated.status, 200, JSON.stringify(updated.json));
  assert.equal(updated.json.profile.fullName, "Updated Student");
  assert.equal(updated.json.profile.contact, "+201000000088");
  assert.equal(updated.json.profile.academicYear, 4);

  const rejectedGender = await call("/api/profile/me", {
    method: "PATCH",
    body: { gender: "prefer_not_to_say" },
    cookie: login.sessionCookie,
  });
  assert.equal(rejectedGender.status, 400);

  const partial = await call("/api/profile/me", {
    method: "PATCH",
    body: { contact: "+201000000077" },
    cookie: login.sessionCookie,
  });
  assert.equal(partial.status, 200, JSON.stringify(partial.json));
  assert.equal(partial.json.profile.gender, "female");
  assert.equal(partial.json.profile.fullName, "Updated Student");
  assert.equal(partial.json.profile.contact, "+201000000077");
  assert.equal(partial.json.profile.academicYear, 4);
  const stored = await prisma.user.findUniqueOrThrow({
    where: { userId: Number(partial.json.profile.id) },
    include: { student: true },
  });
  assert.equal(stored.fullName, "Updated Student");
  assert.equal(stored.student.academicYear, 4);

  const organizerLogin = await call("/api/auth/login", {
    method: "POST",
    body: { email: organizerEmail, password },
  });
  assert.equal(organizerLogin.status, 200, JSON.stringify(organizerLogin.json));
  const forbiddenYear = await call("/api/profile/me", {
    method: "PATCH",
    body: { academicYear: 3 },
    cookie: organizerLogin.sessionCookie,
  });
  assert.equal(forbiddenYear.status, 400);
  const organizerUpdate = await call("/api/profile/me", {
    method: "PATCH",
    body: { fullName: "Updated Organizer" },
    cookie: organizerLogin.sessionCookie,
  });
  assert.equal(organizerUpdate.status, 200, JSON.stringify(organizerUpdate.json));
  assert.equal(organizerUpdate.json.profile.fullName, "Updated Organizer");
  assert.equal(organizerUpdate.json.profile.academicYear, null);
});

test("optional profile photo is private to its owner and falls back to initials", async () => {
  const { v2: cloudinary } = await import("cloudinary");
  const { PassThrough } = await import("node:stream");
  const originalUpload = cloudinary.uploader.upload_stream;
  const originalDestroy = cloudinary.uploader.destroy;
  const login = await call("/api/auth/login", {
    method: "POST", body: { email: studentEmail, password },
  });
  assert.equal(login.status, 200);
  const cookie = login.sessionCookie;
  const photoPath = "/api/profile/me/photo";
  const form = (bytes, type) => {
    const data = new FormData();
    data.append("photo", new Blob([new Uint8Array(bytes)], { type }), "photo.png");
    return data;
  };
  const photoRequest = (body, session = cookie) => fetch(url(photoPath), {
    method: "PUT", headers: { Origin: baseUrl, ...(session ? { Cookie: session } : {}) },
    body,
  });
  try {
    assert.equal((await photoRequest(form([137, 80, 78, 71, 13, 10, 26, 10], "image/png"), null)).status, 401);
    assert.equal((await photoRequest(form([1, 2, 3], "image/png"))).status, 400);
    assert.equal((await photoRequest(form([1, 2, 3], "text/plain"))).status, 400);
    assert.equal((await call(photoPath, { method: "DELETE", cookie })).status, 204);
    const before = await call("/api/profile/me", { cookie });
    assert.equal(before.json.profile.profilePhotoUrl, null);
    cloudinary.uploader.upload_stream = (_options, callback) => {
      const stream = new PassThrough();
      stream.on("data", () => {});
      stream.on("end", () => callback(null, {
        secure_url: "https://res.cloudinary.com/test/image/upload/profile-photo.png",
      }));
      return stream;
    };
    cloudinary.uploader.destroy = async () => ({ result: "ok" });
    const saved = await photoRequest(form([137, 80, 78, 71, 13, 10, 26, 10], "image/png"));
    assert.equal(saved.status, 200, await saved.clone().text());
    assert.match((await saved.json()).profilePhotoUrl, /^https:/);
    assert.match((await prisma.user.findUniqueOrThrow({
      where: { userId: Number(before.json.profile.id) },
    })).profilePhotoUrl, /^https:/);
    const removed = await call(photoPath, { method: "DELETE", cookie });
    assert.equal(removed.status, 204);
    assert.equal((await call("/api/profile/me", { cookie })).json.profile.profilePhotoUrl, null);
  } finally {
    cloudinary.uploader.upload_stream = originalUpload;
    cloudinary.uploader.destroy = originalDestroy;
  }
});

test("password change revokes sessions and replaces the password", async () => {
  const login = await call("/api/auth/login", {
    method: "POST",
    body: { email: studentEmail, password },
  });
  const cookie = login.sessionCookie;

  const changed = await call("/api/auth/change-password", {
    method: "POST",
    body: { currentPassword: password, newPassword },
    cookie,
  });
  assert.equal(changed.status, 204, JSON.stringify(changed.json));

  const oldSession = await call("/api/auth/me", { cookie });
  assert.equal(oldSession.status, 401);

  const oldLogin = await call("/api/auth/login", {
    method: "POST",
    body: { email: studentEmail, password },
  });
  assert.equal(oldLogin.status, 401);

  const newLogin = await call("/api/auth/login", {
    method: "POST",
    body: { email: studentEmail, password: newPassword },
  });
  assert.equal(newLogin.status, 200, JSON.stringify(newLogin.json));
});

test("password recovery verifies an OTP, replaces the password and revokes sessions", async () => {
  const activeLogin = await call("/api/auth/login", {
    method: "POST",
    body: { email: studentEmail, password: newPassword },
  });
  assert.equal(activeLogin.status, 200, JSON.stringify(activeLogin.json));

  const outboxBeforeUnknown = outbox.length;
  const unknown = await call("/api/auth/password-resets", {
    method: "POST",
    body: { email: `unknown.${run}@irlg.test` },
  });
  assert.equal(unknown.status, 404);
  assert.equal(unknown.json.error.code, "EMAIL_NOT_FOUND");
  assert.equal(outbox.length, outboxBeforeUnknown);

  const outboxBeforeReset = outbox.length;
  const concurrentRequests = await Promise.all([
    call("/api/auth/password-resets", {
      method: "POST",
      body: { email: studentEmail },
    }),
    call("/api/auth/password-resets", {
      method: "POST",
      body: { email: studentEmail },
    }),
  ]);
  assert.deepEqual(concurrentRequests.map((request) => request.status), [202, 202]);
  assert.equal(outbox.length, outboxBeforeReset + 1);
  assert.equal(
    await prisma.passwordReset.count({
      where: { user: { email: studentEmail }, consumedAt: null },
    }),
    1,
  );

  const validCode = latestCode();
  const invalid = await call("/api/auth/password-resets/verify", {
    method: "POST",
    body: { email: studentEmail, code: validCode === "000000" ? "000001" : "000000" },
  });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.json.error.code, "INVALID_OR_EXPIRED_CODE");

  await prisma.passwordReset.updateMany({
    where: { user: { email: studentEmail }, consumedAt: null },
    data: {
      createdAt: new Date(Date.now() - 120_000),
      expiresAt: new Date(Date.now() - 1_000),
    },
  });
  const expired = await call("/api/auth/password-resets/verify", {
    method: "POST",
    body: { email: studentEmail, code: validCode },
  });
  assert.equal(expired.status, 400);
  assert.equal(expired.json.error.code, "INVALID_OR_EXPIRED_CODE");

  await prisma.passwordReset.updateMany({
    where: { user: { email: studentEmail }, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  const requestedAgain = await call("/api/auth/password-resets", {
    method: "POST",
    body: { email: studentEmail },
  });
  assert.equal(requestedAgain.status, 202);

  const code = latestCode();
  const attempts = await Promise.all([
    call("/api/auth/password-resets/verify", {
      method: "POST",
      body: { email: studentEmail, code },
    }),
    call("/api/auth/password-resets/verify", {
      method: "POST",
      body: { email: studentEmail, code },
    }),
  ]);
  assert.deepEqual(attempts.map((attempt) => attempt.status).sort(), [200, 400]);
  const verified = attempts.find((attempt) => attempt.status === 200);
  assert.equal(typeof verified.json.resetToken, "string");

  const confirmed = await call("/api/auth/password-resets/confirm", {
    method: "POST",
    body: { resetToken: verified.json.resetToken, newPassword: resetPassword },
  });
  assert.equal(confirmed.status, 204, JSON.stringify(confirmed.json));

  const unrevokedSessions = await prisma.session.count({
    where: { user: { email: studentEmail }, revokedAt: null },
  });
  assert.equal(unrevokedSessions, 0);

  const reused = await call("/api/auth/password-resets/confirm", {
    method: "POST",
    body: { resetToken: verified.json.resetToken, newPassword },
  });
  assert.equal(reused.status, 400);
  assert.equal(reused.json.error.code, "INVALID_OR_EXPIRED_RESET");

  const revoked = await call("/api/auth/me", { cookie: activeLogin.sessionCookie });
  assert.equal(revoked.status, 401);

  const oldPassword = await call("/api/auth/login", {
    method: "POST",
    body: { email: studentEmail, password: newPassword },
  });
  assert.equal(oldPassword.status, 401);

  const recovered = await call("/api/auth/login", {
    method: "POST",
    body: { email: studentEmail, password: resetPassword },
  });
  assert.equal(recovered.status, 200, JSON.stringify(recovered.json));
});

test("auth rate limiters return 429", async () => {
  let loginLimited = false;
  for (let attempt = 0; attempt < 31; attempt += 1) {
    const result = await call("/api/auth/login", {
      method: "POST",
      body: { email: "invalid-email", password: "invalid" },
    });
    if (result.status === 429) {
      loginLimited = true;
      break;
    }
  }
  assert.equal(loginLimited, true);

  const login = await call("/api/auth/login", {
    method: "POST",
    body: { email: studentEmail, password: resetPassword },
  });
  assert.equal(login.status, 429, "login limiter should still be active for this IP");

  let resetLimited = false;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const result = await call("/api/auth/password-resets", {
      method: "POST",
      body: { email: `limited.${attempt}.${run}@irlg.test` },
    });
    if (result.status === 429) {
      resetLimited = true;
      break;
    }
  }
  assert.equal(resetLimited, true);
});
