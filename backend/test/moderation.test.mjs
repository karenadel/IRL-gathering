import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import bcrypt from "bcryptjs";
import "dotenv/config";

if (
  !process.env.TEST_DATABASE_URL ||
  process.env.TEST_DATABASE_URL === process.env.DATABASE_URL ||
  process.env.TEST_DATABASE_ISOLATED !== "yes"
) {
  throw new Error(
    "Moderation tests require a distinct TEST_DATABASE_URL and TEST_DATABASE_ISOLATED=yes",
  );
}

const databaseIdentity = (connectionString) => {
  const parsed = new URL(connectionString);
  return `${parsed.hostname.replace(/-pooler(?=\.)/, "")}${parsed.pathname}${parsed.searchParams.get("schema") ?? "public"}`;
};
if (
  databaseIdentity(process.env.TEST_DATABASE_URL) ===
  databaseIdentity(process.env.DATABASE_URL)
) {
  throw new Error(
    "TEST_DATABASE_URL must point to a different database, not just a pooled URL",
  );
}

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_MAIL_TRANSPORT = "memory";

const { app } = await import("../dist/src/app.js");
const { prisma } = await import("../dist/src/config/prisma.js");

const run = Date.now().toString(36);
const password = "CorrectHorse!2345";
const users = {};
const createdUserIds = [];
let server;
let baseUrl;

async function createUser(role, suffix, extra = {}) {
  const passwordHash = await bcrypt.hash(password, 4);
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        fullName: `${role} ${suffix}`,
        email:
          role === "student"
            ? `${suffix}.${run}@eng-st.cu.edu.eg`
            : `${suffix}.${run}@irlg.test`,
        passwordHash,
        contact: "+201000000098",
        gender: "female",
        role,
        emailVerifiedAt: new Date(),
        ...extra,
      },
    });

    if (role === "student") {
      await tx.student.create({
        data: {
          userId: created.userId,
          academicYear: 2,
          onboardingCompletedAt: new Date(),
        },
      });
    } else if (role === "moderator") {
      await tx.moderator.create({
        data: {
          userId: created.userId,
          approvalStatus: "approved",
          requestedAt: new Date(),
          decidedAt: new Date(),
          decidedByAdminId: users.admin.userId,
        },
      });
    } else if (role === "administrator") {
      await tx.administrator.create({ data: { userId: created.userId } });
    }

    return created;
  });
  createdUserIds.push(user.userId);

  return user;
}

async function call(path, { method = "GET", body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;
  if (method !== "GET") headers.Origin = baseUrl;

  const response = await fetch(new URL(path, baseUrl), {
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
  return {
    status: response.status,
    json,
    cookie: setCookie ? setCookie.split(";")[0] : null,
  };
}

async function login(user) {
  const result = await call("/api/auth/login", {
    method: "POST",
    body: { email: user.email, password },
  });
  assert.equal(result.status, 200, JSON.stringify(result.json));
  assert.ok(result.cookie);
  return result.cookie;
}

before(async () => {
  users.admin = await createUser("administrator", "admin");
  users.moderator = await createUser("moderator", "moderator");
  users.studentA = await createUser("student", "student-a");
  users.studentB = await createUser("student", "student-b");

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }

  await prisma.$transaction(async (tx) => {
    await tx.accountSanction.deleteMany({
      where: {
        OR: [
          { receivedByUserId: { in: createdUserIds } },
          { issuedByUserId: { in: createdUserIds } },
        ],
      },
    });
    await tx.report.deleteMany({ where: { submittedByStudentId: { in: createdUserIds } } });
    await tx.userBlock.deleteMany({
      where: {
        OR: [
          { blockingUserId: { in: createdUserIds } },
          { blockedUserId: { in: createdUserIds } },
        ],
      },
    });
    await tx.session.deleteMany({ where: { userId: { in: createdUserIds } } });
    await tx.student.deleteMany({ where: { userId: { in: createdUserIds } } });
    await tx.moderator.deleteMany({ where: { userId: { in: createdUserIds } } });
    await tx.administrator.deleteMany({
      where: { userId: { in: createdUserIds } },
    });
    await tx.user.deleteMany({ where: { userId: { in: createdUserIds } } });
  });

  await prisma.$disconnect();
});

test("block and unblock are authenticated, self-safe, and idempotent", async () => {
  const cookie = await login(users.studentA);

  const self = await call(`/api/blocks/${users.studentA.userId}`, {
    method: "PUT",
    cookie,
  });
  assert.equal(self.status, 400);
  assert.equal(self.json.error.code, "SELF_BLOCK_FORBIDDEN");

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const blocked = await call(`/api/blocks/${users.studentB.userId}`, {
      method: "PUT",
      cookie,
    });
    assert.equal(blocked.status, 200, JSON.stringify(blocked.json));
  }

  const list = await call("/api/blocks", { cookie });
  assert.equal(list.status, 200);
  assert.equal(list.json.blocks.length, 1);
  assert.equal(list.json.blocks[0].user.id, String(users.studentB.userId));

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const unblocked = await call(`/api/blocks/${users.studentB.userId}`, {
      method: "DELETE",
      cookie,
    });
    assert.equal(unblocked.status, 204);
  }
});

test("approved moderator suspends, sessions are revoked, and admin revokes", async () => {
  const moderatorCookie = await login(users.moderator);
  const targetCookie = await login(users.studentB);
  const adminCookie = await login(users.admin);
  const regularUserCookie = await login(users.studentA);

  const targetSearch = await call(
    `/api/moderation/users?search=${encodeURIComponent(users.studentB.email)}`,
    { cookie: moderatorCookie },
  );
  assert.equal(targetSearch.status, 200, JSON.stringify(targetSearch.json));
  assert.equal(targetSearch.json.users.length, 1);
  assert.equal(targetSearch.json.users[0].id, String(users.studentB.userId));

  const forbiddenIssue = await call(
    `/api/moderation/users/${users.studentB.userId}/account-sanctions`,
    {
      method: "POST",
      cookie: regularUserCookie,
      body: { type: "warning", reason: "Not allowed" },
    },
  );
  assert.equal(forbiddenIssue.status, 403);

  const issued = await call(
    `/api/moderation/users/${users.studentB.userId}/account-sanctions`,
    {
      method: "POST",
      cookie: moderatorCookie,
      body: { type: "suspension", reason: "Focused integration test" },
    },
  );
  assert.equal(issued.status, 201, JSON.stringify(issued.json));
  assert.equal(issued.json.sanction.type, "suspension");
  assert.equal(issued.json.sanction.receivedByName, users.studentB.fullName);
  assert.equal(issued.json.sanction.issuedByName, users.moderator.fullName);
  assert.equal(issued.json.sanction.revokedByName, null);
  assert.equal(issued.json.sanction.reportReason, null);
  const moderatorHistory = await call(
    `/api/moderation/account-sanctions?userId=${users.studentB.userId}&status=all`,
    { cookie: moderatorCookie },
  );
  assert.equal(moderatorHistory.status, 200, JSON.stringify(moderatorHistory.json));
  assert.equal(moderatorHistory.json.sanctions.find(
    (row) => row.id === issued.json.sanction.id,
  ).issuedByName, users.moderator.fullName);

  const duplicate = await call(
    `/api/moderation/users/${users.studentB.userId}/account-sanctions`,
    {
      method: "POST",
      cookie: moderatorCookie,
      body: { type: "suspension", reason: "Duplicate" },
    },
  );
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.json.error.code, "SANCTION_ALREADY_ACTIVE");

  const ban = await call(
    `/api/moderation/users/${users.studentB.userId}/account-sanctions`,
    {
      method: "POST",
      cookie: adminCookie,
      body: { type: "ban", reason: "Escalated for state recalculation test" },
    },
  );
  assert.equal(ban.status, 201, JSON.stringify(ban.json));

  const oldSession = await call("/api/auth/me", { cookie: targetCookie });
  assert.equal(oldSession.status, 401);

  const restrictedLogin = await call("/api/auth/login", {
    method: "POST",
    body: { email: users.studentB.email, password },
  });
  assert.equal(restrictedLogin.status, 403);
  assert.equal(restrictedLogin.json.error.code, "ACCOUNT_SUSPENDED");

  const moderatorRevoke = await call(
    `/api/moderation/account-sanctions/${issued.json.sanction.id}/revoke`,
    { method: "POST", cookie: moderatorCookie },
  );
  assert.equal(moderatorRevoke.status, 403);

  const revoked = await call(
    `/api/moderation/account-sanctions/${issued.json.sanction.id}/revoke`,
    { method: "POST", cookie: adminCookie },
  );
  assert.equal(revoked.status, 200, JSON.stringify(revoked.json));
  assert.ok(revoked.json.sanction.revokedAt);
  assert.equal(revoked.json.sanction.revokedByName, users.admin.fullName);

  const stillBanned = await call("/api/auth/login", {
    method: "POST",
    body: { email: users.studentB.email, password },
  });
  assert.equal(stillBanned.status, 403);

  const banRevoked = await call(
    `/api/moderation/account-sanctions/${ban.json.sanction.id}/revoke`,
    { method: "POST", cookie: adminCookie },
  );
  assert.equal(banRevoked.status, 200, JSON.stringify(banRevoked.json));

  const restoredCookie = await login(users.studentB);
  assert.ok(restoredCookie);
});

test("resolved reports can be linked to one sanction on the reported account", async () => {
  const reporterCookie = await login(users.studentA);
  const moderatorCookie = await login(users.moderator);
  const adminCookie = await login(users.admin);
  const submitted = await call("/api/reports", {
    method: "POST", cookie: reporterCookie,
    body: {
      targetType: "user", targetId: users.studentB.userId,
      severity: "medium", reason: "Report needing a linked warning",
    },
  });
  assert.equal(submitted.status, 201, JSON.stringify(submitted.json));
  const reportId = Number(submitted.json.id);
  const endpoint = `/api/moderation/users/${users.studentB.userId}/account-sanctions`;
  const sanctionBody = { type: "warning", reason: "Report reviewed", reportId };
  assert.equal((await call(endpoint, { method: "POST", cookie: adminCookie, body: sanctionBody })).status, 409);
  assert.equal((await call(endpoint, {
    method: "POST", cookie: adminCookie, body: { ...sanctionBody, reportId: "not-an-id" },
  })).status, 400);
  const decided = await call(`/api/moderation/reports/${reportId}/decision`, {
    method: "PATCH", cookie: moderatorCookie, body: { decisionType: "resolved", reason: "Issue a warning" },
  });
  assert.equal(decided.status, 200, JSON.stringify(decided.json));
  const wrongAccount = await call(`/api/moderation/users/${users.studentA.userId}/account-sanctions`, {
    method: "POST", cookie: adminCookie, body: sanctionBody,
  });
  assert.equal(wrongAccount.status, 409);
  assert.equal(wrongAccount.json.error.code, "REPORT_TARGET_MISMATCH");
  const issued = await call(endpoint, { method: "POST", cookie: moderatorCookie, body: sanctionBody });
  assert.equal(issued.status, 201, JSON.stringify(issued.json));
  assert.equal(issued.json.sanction.reportId, String(reportId));
  assert.equal(issued.json.sanction.receivedByName, users.studentB.fullName);
  assert.equal(issued.json.sanction.issuedByName, users.moderator.fullName);
  assert.equal(issued.json.sanction.reportReason, "Report needing a linked warning");
  assert.equal(issued.json.sanction.reportSeverity, "medium");
  const stored = await prisma.accountSanction.findUniqueOrThrow({
    where: { sanctionId: Number(issued.json.sanction.id) },
  });
  assert.equal(stored.reportId, reportId);
  const duplicate = await call(endpoint, { method: "POST", cookie: adminCookie, body: sanctionBody });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.json.error.code, "REPORT_ALREADY_SANCTIONED");
});
