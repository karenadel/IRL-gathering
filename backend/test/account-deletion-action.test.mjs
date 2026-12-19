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
) throw new Error("Deletion action tests require a distinct isolated test DB");
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_MAIL_TRANSPORT = "memory";

const ownerPassword = "Owner deletion test passphrase 2026";
// The production verifier rejects weak bcrypt cost factors, so use cost 12.
process.env.ACCOUNT_DELETION_PASSWORD_HASH = await bcrypt.hash(ownerPassword, 12);

const { app } = await import("../dist/src/app.js");
const { prisma } = await import("../dist/src/config/prisma.js");
const { deleteAccount, deletionPermission } = await import(
  "../dist/src/features/administration/account-deletion.service.js"
);
const { openApiDocument } = await import("../dist/src/openapi.js");

test("deletion permission matrix matches D-032/D-033", () => {
  assert.equal(deletionPermission(1, false, 2, "student", false), true);
  assert.equal(deletionPermission(1, false, 2, "moderator", false), true);
  assert.equal(deletionPermission(1, false, 2, "administrator", false), false);
  assert.equal(deletionPermission(1, true, 2, "administrator", false), true);
  assert.equal(deletionPermission(1, true, 2, "administrator", true), false);
  assert.equal(deletionPermission(1, true, 1, "administrator", true), false);
  assert.match(
    openApiDocument.paths["/api/admin/accounts/{userId}"].delete.summary,
    /owner password/i,
  );
});

test("only the owner password plus an eligible administrator deletes an account", async () => {
  const users = [];
  const suffix = `${Date.now()}-${process.pid}`;
  const accountPassword = "Test-only account password 43";
  const passwordHash = await bcrypt.hash(accountPassword, 4);
  let server;
  try {
    const create = async (role, name) => {
      const user = await prisma.$transaction(async (tx) => {
        const row = await tx.user.create({
          data: {
            email: `delete.action.${name}.${suffix}@${role === "student" ? "eng-st.cu.edu.eg" : "irlg.test"}`,
            fullName: `Action ${name}`,
            role,
            gender: "female",
            contact: `+201000000${String(users.length + 10).padStart(3, "0")}`,
            passwordHash,
            emailVerifiedAt: new Date(),
          },
        });
        if (role === "administrator") {
          await tx.administrator.create({ data: { userId: row.userId } });
        } else {
          await tx.student.create({
            data: { userId: row.userId, academicYear: 2, onboardingCompletedAt: new Date() },
          });
        }
        return row;
      });
      users.push(user.userId);
      return user;
    };
    const adminA = await create("administrator", "admin-a");
    const adminB = await create("administrator", "admin-b");
    const target = await create("student", "target");
    const raceAdmin = await create("administrator", "race-admin");
    const loginRaceAdmin = await create("administrator", "login-race-admin");
    const sanctionAdmin = await create("administrator", "sanction-admin");
    const rateAdmin = await create("administrator", "rate-admin");
    const raceTarget = await create("student", "race-target");
    const loginRaceTarget = await create("student", "login-race-target");
    const sanctionTarget = await create("student", "sanction-target");
    const adminTarget = await create("administrator", "admin-target");
    const deletedActorTarget = await create("student", "deleted-actor-target");

    const absolute = await prisma.administrator.findFirst({
      where: { isAbsolute: true, user: { deletedAt: null } },
      select: { userId: true },
    });
    assert.ok(absolute, "the isolated DB must have a designated absolute admin");
    assert.ok(
      !users.includes(absolute.userId),
      "the disposable actors must not include the designated absolute admin",
    );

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
      return {
        status: response.status,
        json: text ? JSON.parse(text) : null,
        cookie: response.headers.get("set-cookie")?.split(";")[0],
      };
    };
    const login = async (user) => {
      const result = await call("/api/auth/login", {
        method: "POST",
        body: { email: user.email, password: accountPassword },
      });
      assert.equal(result.status, 200);
      return result.cookie;
    };
    const adminACookie = await login(adminA);
    const adminBCookie = await login(adminB);
    const targetCookie = await login(target);
    const raceCookie = await login(raceAdmin);
    const loginRaceCookie = await login(loginRaceAdmin);
    const sanctionCookie = await login(sanctionAdmin);
    const rateCookie = await login(rateAdmin);
    assert.equal((await call("/api/auth/me", { cookie: targetCookie })).status, 200);
    const adminIdentity = await call("/api/auth/me", { cookie: adminACookie });
    assert.equal(adminIdentity.json.user.isAbsolute, false);
    assert.equal(openApiDocument.components.schemas.PublicIdentity.properties.isAbsolute.type, "boolean");

    const deleteAs = (cookie, userId, deletionPassword = ownerPassword) =>
      call(`/api/admin/accounts/${userId}`, {
        method: "DELETE",
        cookie,
        body: { deletionPassword },
      });

    assert.equal((await deleteAs(targetCookie, adminB.userId)).status, 403);
    const wrong = await deleteAs(adminACookie, target.userId, "Wrong owner password 2026");
    assert.equal(wrong.status, 403);
    assert.equal(wrong.json.error.code, "INVALID_DELETION_PASSWORD");
    assert.equal((await deleteAs(adminACookie, adminB.userId)).status, 403);
    assert.equal((await deleteAs(adminACookie, absolute.userId)).status, 403);
    assert.equal((await deleteAs(adminACookie, adminA.userId)).status, 403);
    assert.equal((await deleteAs(adminACookie, "abc")).status, 400);
    assert.equal(
      await prisma.user.findUnique({ where: { userId: target.userId } }).then((u) => u.deletedAt),
      null,
    );

    // Valid password and eligible target: the transaction deletes and invalidates.
    await prisma.emailVerification.create({
      data: {
        userId: target.userId,
        challengeId: `challenge-${suffix}`,
        email: target.email,
        codeHash: "a".repeat(64),
        expiresAt: new Date(Date.now() + 600_000),
      },
    });
    await prisma.passwordReset.create({
      data: {
        userId: target.userId,
        tokenHash: "b".repeat(64),
        expiresAt: new Date(Date.now() + 600_000),
      },
    });

    const deleted = await deleteAs(adminACookie, target.userId);
    assert.equal(deleted.status, 204);

    const row = await prisma.user.findUniqueOrThrow({ where: { userId: target.userId } });
    assert.ok(row.deletedAt instanceof Date);
    assert.equal(row.deletedByAdminId, adminA.userId);
    assert.equal(row.accountState, "deactivated");
    assert.match(row.email, /^deleted-\d+-[a-f0-9]{24}@irlg\.invalid$/);
    assert.notEqual(row.email, target.email);
    assert.equal(row.fullName, "Deleted user");
    assert.equal(row.contact, "");
    assert.equal(row.gender, "redacted");
    assert.equal(row.emailVerifiedAt, null);
    assert.equal(await prisma.user.findUnique({ where: { email: target.email } }), null);
    const sessions = await prisma.session.findMany({ where: { userId: target.userId } });
    assert.ok(sessions.length >= 1);
    assert.ok(sessions.every((session) => session.revokedAt instanceof Date));
    assert.equal(
      await prisma.passwordReset.count({ where: { userId: target.userId, consumedAt: null } }),
      0,
    );
    assert.equal(
      await prisma.emailVerification.count({ where: { userId: target.userId, consumedAt: null } }),
      0,
    );
    assert.equal((await call("/api/auth/me", { cookie: targetCookie })).status, 401);
    const relogin = await call("/api/auth/login", {
      method: "POST",
      body: { email: target.email, password: accountPassword },
    });
    assert.equal(relogin.status, 401);
    assert.equal(relogin.json.error.code, "INVALID_CREDENTIALS");
    const replacement = await call("/api/auth/register/student", {
      method: "POST",
      body: {
        email: target.email, fullName: "New Account Holder",
        password: "Different account password 2026", gender: "female",
        contact: "+201000000099", academicYear: 2,
      },
    });
    assert.equal(replacement.status, 201, JSON.stringify(replacement.json));
    assert.notEqual(replacement.json.user.id, String(target.userId));
    users.push(Number(replacement.json.user.id));

    const repeated = await deleteAs(adminACookie, target.userId);
    assert.equal(repeated.status, 409);
    assert.equal(repeated.json.error.code, "ACCOUNT_ALREADY_DELETED");
    assert.equal((await deleteAs(adminACookie, 2_147_483_647)).status, 404);
    assert.equal((await call("/api/auth/me", { cookie: adminACookie })).status, 200);
    assert.equal((await call("/api/auth/me", { cookie: adminBCookie })).status, 200);

    // Two eligible deletes racing on one target: the row lock serializes them
    // and the conditional update makes the loser a 409.
    const concurrent = await Promise.all([
      deleteAs(raceCookie, raceTarget.userId),
      deleteAs(raceCookie, raceTarget.userId),
    ]);
    assert.deepEqual(
      concurrent.map((result) => result.status).sort(),
      [204, 409],
    );
    const raceRow = await prisma.user.findUniqueOrThrow({
      where: { userId: raceTarget.userId },
    });
    assert.equal(raceRow.deletedByAdminId, raceAdmin.userId);

    // Login racing deletion must never leave a usable session. The owner
    // password check (bcrypt cost 12) usually lets login finish first; the
    // locked INSERT then re-checks deletedAt, so 401 is also correct if the
    // delete commits between login's read and its session insert.
    const loginRace = await Promise.all([
      deleteAs(loginRaceCookie, loginRaceTarget.userId),
      call("/api/auth/login", {
        method: "POST",
        body: { email: loginRaceTarget.email, password: accountPassword },
      }),
    ]);
    const [loginRaceDelete, loginRaceLogin] = loginRace;
    assert.equal(loginRaceDelete.status, 204);
    assert.ok([200, 401, 403].includes(loginRaceLogin.status));
    if (loginRaceLogin.status === 200) {
      const racedIdentity = await call("/api/auth/me", {
        cookie: loginRaceLogin.cookie,
      });
      assert.ok([401, 403].includes(racedIdentity.status));
    }
    const loginRaceSessions = await prisma.session.findMany({
      where: { userId: loginRaceTarget.userId },
    });
    assert.ok(loginRaceSessions.every((session) => session.revokedAt instanceof Date));

    // Revoking a suspension after deletion must be refused. A successful
    // revoke would recalculate the account to "active", violating the deletion
    // CHECK, so this fails loudly if the deleted-target guard is removed. A
    // truly concurrent HTTP interleaving cannot be forced because the owner
    // password is verified before the transaction opens.
    const raceSanction = await prisma.accountSanction.create({
      data: {
        receivedByUserId: sanctionTarget.userId,
        issuedByUserId: sanctionAdmin.userId,
        sanctionType: "suspension",
        reason: "Deletion race fixture",
      },
    });
    assert.equal((await deleteAs(sanctionCookie, sanctionTarget.userId)).status, 204);
    const sanctionRevocation = await call(
      `/api/moderation/account-sanctions/${raceSanction.sanctionId}/revoke`,
      { method: "POST", cookie: sanctionCookie },
    );
    assert.equal(sanctionRevocation.status, 409);
    assert.equal(sanctionRevocation.json.error.code, "ACCOUNT_DELETED");
    const sanctionRaceRow = await prisma.user.findUniqueOrThrow({
      where: { userId: sanctionTarget.userId },
    });
    assert.ok(sanctionRaceRow.deletedAt instanceof Date);
    assert.equal(sanctionRaceRow.accountState, "deactivated");

    // The designated absolute admin can delete a regular administrator through
    // the service transaction (the HTTP route only adds the password gate).
    await deleteAccount(absolute.userId, adminTarget.userId);
    const absoluteDeleted = await prisma.user.findUniqueOrThrow({
      where: { userId: adminTarget.userId },
    });
    assert.equal(absoluteDeleted.deletedByAdminId, absolute.userId);
    assert.equal(absoluteDeleted.accountState, "deactivated");
    const formerStudentAdmin = await create("student", "former-student-admin");
    await prisma.$transaction(async (tx) => {
      await tx.administrator.create({ data: { userId: formerStudentAdmin.userId } });
      await tx.user.update({
        where: { userId: formerStudentAdmin.userId },
        data: { role: "administrator" },
      });
    });
    await deleteAccount(absolute.userId, formerStudentAdmin.userId);
    assert.equal(
      (await prisma.student.findUniqueOrThrow({
        where: { userId: formerStudentAdmin.userId },
      })).academicYear,
      0,
      "retained historical Student details must be anonymized after a role change",
    );
    await assert.rejects(
      () => deleteAccount(adminTarget.userId, deletedActorTarget.userId),
      (error) => error.status === 403,
    );
    // A regular admin cannot delete an administrator even if the route-level
    // role check is bypassed; the service refuses before locking (pre-check).
    await assert.rejects(
      () => deleteAccount(adminA.userId, absolute.userId),
      (error) => error.status === 403,
    );
    const suspendedAdmin = await create("administrator", "suspended-admin");
    await prisma.user.update({
      where: { userId: suspendedAdmin.userId },
      data: { accountState: "suspended" },
    });
    await assert.rejects(
      () => deleteAccount(suspendedAdmin.userId, deletedActorTarget.userId),
      (error) => error.status === 403,
    );

    // The per-admin limiter counts every attempt, including 404 misses.
    const rateStatuses = [];
    for (let attempt = 0; attempt < 11; attempt += 1) {
      rateStatuses.push(
        (await deleteAs(rateCookie, 2_147_483_640 - attempt)).status,
      );
    }
    assert.deepEqual(rateStatuses.slice(0, 10), Array(10).fill(404));
    assert.equal(rateStatuses[10], 429);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (users.length) {
      await prisma.$transaction(async (tx) => {
        await tx.user.updateMany({
          where: { userId: { in: users } },
          data: { deletedAt: null, deletedByAdminId: null },
        });
        await tx.emailVerification.deleteMany({ where: { userId: { in: users } } });
        await tx.passwordReset.deleteMany({ where: { userId: { in: users } } });
        await tx.session.deleteMany({ where: { userId: { in: users } } });
        await tx.accountSanction.deleteMany({
          where: {
            OR: [
              { receivedByUserId: { in: users } },
              { issuedByUserId: { in: users } },
            ],
          },
        });
        await tx.student.deleteMany({ where: { userId: { in: users } } });
        await tx.administrator.deleteMany({ where: { userId: { in: users } } });
        await tx.user.deleteMany({ where: { userId: { in: users } } });
      });
    }
    await prisma.$disconnect();
  }
});
