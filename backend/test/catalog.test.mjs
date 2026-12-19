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
    "Catalog tests require a distinct TEST_DATABASE_URL and TEST_DATABASE_ISOLATED=yes",
  );
}

const databaseIdentity = (connectionString) => {
  if (!connectionString) return null;
  const parsed = new URL(connectionString);
  const host = parsed.hostname.replace(/-pooler(?=\.)/, "").toLowerCase();
  const schema = parsed.searchParams.get("schema") ?? "public";
  return `${host}:${parsed.port}${parsed.pathname}:${schema}`;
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
const { openApiDocument } = await import("../dist/src/openapi.js");

const run = `${Date.now().toString(36)}-${process.pid}`;
const password = "CorrectHorse!2345";
const users = {};
const cookies = {};
const createdUserIds = [];
const createdInterestIds = [];
const createdVenueIds = [];
const createdOutingIds = [];
let server;
let baseUrl;

async function createUser(role, suffix) {
  const passwordHash = await bcrypt.hash(password, 4);
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        fullName: `Catalog ${role} ${suffix} ${run}`,
        email:
          role === "student"
            ? `catalog.${suffix}.${run}@eng-st.cu.edu.eg`
            : `catalog.${suffix}.${run}@irlg.test`,
        passwordHash,
        contact: "+201000000091",
        gender: role === "student" ? "female" : "male",
        role,
        emailVerifiedAt: new Date(),
      },
    });

    if (role === "student") {
      await tx.student.create({
        data: {
          userId: created.userId,
          academicYear: 2,
        },
      });
    } else if (role === "moderator") {
      await tx.moderator.create({ data: { userId: created.userId, approvalStatus: "approved", decidedByAdminId: users.admin.userId, decidedAt: new Date() } });
    } else {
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

async function createInterest(cookie, suffix) {
  const result = await call("/api/interests/custom", {
    method: "POST",
    cookie,
    body: {
      name: `Catalog Interest ${suffix} ${run}`,
      category: `Category ${run}`,
    },
  });
  assert.equal(result.status, 201, JSON.stringify(result.json));
  const id = Number(result.json.id);
  createdInterestIds.push(id);
  return { id, result };
}

before(async () => {
  users.studentA = await createUser("student", "student-a");
  users.studentB = await createUser("student", "student-b");
  users.admin = await createUser("administrator", "admin");
  users.moderator = await createUser("moderator", "moderator");

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  cookies.studentA = await login(users.studentA);
  cookies.studentB = await login(users.studentB);
  cookies.admin = await login(users.admin);
  cookies.moderator = await login(users.moderator);
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));

  if (createdUserIds.length > 0) {
    await prisma.$transaction(async (tx) => {
      await tx.outing.deleteMany({ where: { outingId: { in: createdOutingIds } } });
      await tx.studentInterest.deleteMany({
        where: {
          OR: [
            { studentId: { in: createdUserIds } },
            { interestId: { in: createdInterestIds } },
          ],
        },
      });
      await tx.interest.deleteMany({
        where: { interestId: { in: createdInterestIds } },
      });
      await tx.venue.deleteMany({ where: { venueId: { in: createdVenueIds } } });
      await tx.session.deleteMany({ where: { userId: { in: createdUserIds } } });
      await tx.student.deleteMany({ where: { userId: { in: createdUserIds } } });
      await tx.moderator.deleteMany({ where: { userId: { in: createdUserIds } } });
      await tx.administrator.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await tx.user.deleteMany({ where: { userId: { in: createdUserIds } } });
    });
  }
  await prisma.$disconnect();
});

test("administrator creates an official interest with unique names across all creators", async () => {
  const endpoint = "/api/admin/interests";
  assert.match(openApiDocument.paths[endpoint].post.summary, /official interest/i);
  const body = { name: `  Official ${run}  `, category: "  Social  " };
  assert.equal((await call(endpoint, { method: "POST", body })).status, 401);
  assert.equal((await call(endpoint, { method: "POST", cookie: cookies.studentA, body })).status, 403);
  assert.equal((await call(endpoint, { method: "POST", cookie: cookies.moderator, body })).status, 403);
  for (const invalid of [
    {},
    { name: "x" },
    { ...body, isCustom: true },
    { name: `Invalid ${run}`, category: 15 },
  ]) {
    const result = await call(endpoint, { method: "POST", cookie: cookies.admin, body: invalid });
    assert.equal(result.status, 400, JSON.stringify(result.json));
    assert.equal(result.json.error.code, "VALIDATION_ERROR");
  }
  await prisma.user.update({ where: { userId: users.admin.userId }, data: { emailVerifiedAt: null } });
  try {
    const unverified = await call(endpoint, { method: "POST", cookie: cookies.admin, body });
    assert.equal(unverified.status, 403);
    assert.equal(unverified.json.error.code, "EMAIL_UNVERIFIED");
  } finally {
    await prisma.user.update({ where: { userId: users.admin.userId }, data: { emailVerifiedAt: new Date() } });
  }

  const created = await call(endpoint, { method: "POST", cookie: cookies.admin, body });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  assert.equal(created.json.name, `Official ${run}`);
  assert.equal(created.json.category, "Social");
  assert.equal(created.json.isCustom, false);
  assert.equal(created.json.canDelete, false);
  const id = Number(created.json.id);
  createdInterestIds.push(id);
  const row = await prisma.interest.findUniqueOrThrow({ where: { interestId: id } });
  assert.equal(row.createdByAdminId, users.admin.userId);
  assert.equal(row.createdByStudentId, null);
  const catalog = await call("/api/interests", { cookie: cookies.studentA });
  assert.ok(catalog.json.interests.some((interest) =>
    interest.id === created.json.id && interest.isCustom === false && interest.canDelete === false));

  const duplicate = await call("/api/interests/custom", {
    method: "POST", cookie: cookies.studentA, body: { name: `OFFICIAL ${run}` },
  });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.json.error.code, "INTEREST_ALREADY_EXISTS");
  const custom = await createInterest(cookies.studentA, "competing-official");
  const customDuplicate = await call(endpoint, {
    method: "POST", cookie: cookies.admin,
    body: { name: `  ${custom.result.json.name.toUpperCase()}  ` },
  });
  assert.equal(customDuplicate.status, 409);

  const raceName = `Catalog race ${run}`;
  const results = await Promise.all([
    call(endpoint, { method: "POST", cookie: cookies.admin, body: { name: raceName } }),
    call("/api/interests/custom", { method: "POST", cookie: cookies.studentA, body: { name: raceName.toUpperCase() } }),
  ]);
  assert.deepEqual(results.map((result) => result.status).sort(), [201, 409]);
  assert.equal(results.find((result) => result.status === 409).json.error.code, "INTEREST_ALREADY_EXISTS");
  createdInterestIds.push(Number(results.find((result) => result.status === 201).json.id));
  assert.equal(await prisma.interest.count({
    where: { interestName: { equals: raceName, mode: "insensitive" } },
  }), 1);
});

test("administrator toggles official and custom interests without deleting history", async () => {
  const created = await call("/api/admin/interests", {
    method: "POST", cookie: cookies.admin,
    body: { name: `Removable official ${run}` },
  });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const interestId = Number(created.json.id);
  createdInterestIds.push(interestId);
  const path = `/api/admin/interests/${interestId}/availability`;
  const toggle = (url, cookie, isActive) => call(url, { method: "PATCH", cookie, body: { isActive } });
  assert.equal((await toggle(path, undefined, false)).status, 401);
  assert.equal((await toggle(path, cookies.studentA, false)).status, 403);
  assert.equal((await toggle("/api/admin/interests/nope/availability", cookies.admin, false)).status, 400);
  assert.equal((await toggle("/api/admin/interests/2147483647/availability", cookies.admin, false)).status, 404);
  const custom = await createInterest(cookies.studentA, "admin-availability");
  assert.equal((await toggle(`/api/admin/interests/${custom.id}/availability`, cookies.admin, false)).status, 200);
  assert.equal((await toggle(`/api/admin/interests/${custom.id}/availability`, cookies.admin, true)).status, 200);
  await prisma.studentInterest.create({ data: { studentId: users.studentA.userId, interestId } });
  assert.equal((await toggle(path, cookies.admin, false)).status, 200);
  assert.equal((await prisma.studentInterest.count({ where: { interestId } })), 1);
  assert.equal((await call("/api/interests", { cookie: cookies.studentB })).json.interests.some(
    (item) => item.id === String(interestId)), false);
  assert.equal((await call("/api/interests", { cookie: cookies.studentA })).json.interests.find(
    (item) => item.id === String(interestId)).isActive, false);
  assert.equal((await call("/api/interests", { cookie: cookies.admin })).json.interests.find(
    (item) => item.id === String(interestId)).isActive, false);
  await assert.rejects(prisma.studentInterest.create({
    data: { studentId: users.studentB.userId, interestId },
  }), /Interest is not available/);
  assert.equal((await call("/api/profile/me/interests", { method: "PUT", cookie: cookies.studentB,
    body: { interestIds: [String(interestId)] } })).status, 409);
  const retained = await call("/api/profile/me/interests", { method: "PUT", cookie: cookies.studentA,
    body: { interestIds: [String(interestId)] } });
  assert.equal(retained.status, 200, JSON.stringify(retained.json));
  assert.equal((await toggle(path, cookies.admin, true)).status, 200);
  const venue = await call("/api/admin/venues", {
    method: "POST", cookie: cookies.admin,
    body: { name: `Interest history venue ${run}`, address: `Address ${run}` },
  });
  assert.equal(venue.status, 201, JSON.stringify(venue.json));
  const venueId = Number(venue.json.id);
  createdVenueIds.push(venueId);
  const outing = await prisma.outing.create({
    data: {
      hostStudentId: users.studentA.userId, venueId, interestId,
      title: `Interest history ${run}`, description: "Retain interest reference",
      startAt: new Date(Date.now() + 86_400_000),
      endAt: new Date(Date.now() + 90_000_000), capacity: 5,
    },
  });
  createdOutingIds.push(outing.outingId);
  assert.equal((await toggle(path, cookies.admin, false)).status, 200);
  assert.equal((await prisma.outing.count({ where: { outingId: outing.outingId } })), 1);
  assert.equal((await toggle(path, cookies.admin, true)).status, 200);
  await prisma.outing.delete({ where: { outingId: outing.outingId } });
  createdOutingIds.pop();
  assert.ok(openApiDocument.paths["/api/admin/interests/{id}/availability"].patch);
  await prisma.studentInterest.deleteMany({ where: { studentId: users.studentA.userId, interestId } });
});

test("administrator edits and permanently deletes unreferenced interests", async () => {
  const endpoint = "/api/admin/interests";
  assert.ok(openApiDocument.paths["/api/admin/interests/{id}"].patch);
  assert.ok(openApiDocument.paths["/api/admin/interests/{id}"].delete);
  const created = await call(endpoint, {
    method: "POST", cookie: cookies.admin,
    body: { name: `Editable official ${run}`, category: "Before" },
  });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const interestId = Number(created.json.id);
  createdInterestIds.push(interestId);
  const path = `${endpoint}/${interestId}`;
  const other = await createInterest(cookies.studentA, "admin-edit-other");

  const validBody = { name: `Valid interest ${run}`, category: "Valid" };
  assert.equal((await call(path, { method: "PATCH", body: validBody })).status, 401);
  assert.equal((await call(path, { method: "PATCH", cookie: cookies.studentA, body: validBody })).status, 403);
  assert.equal((await call(path, { method: "PATCH", cookie: cookies.moderator, body: validBody })).status, 403);
  assert.equal((await call(path, { method: "DELETE" })).status, 401);
  assert.equal((await call(path, { method: "DELETE", cookie: cookies.studentA })).status, 403);
  for (const invalid of [
    {},
    { name: "x" },
    { name: "Valid interest", category: 5 },
    { name: "Valid interest", category: "x".repeat(101) },
    { name: "Valid interest", icon: "not-an-icon" },
    { name: "Valid interest", extra: true },
  ]) {
    const result = await call(path, { method: "PATCH", cookie: cookies.admin, body: invalid });
    assert.equal(result.status, 400, JSON.stringify(invalid));
    assert.equal(result.json.error.code, "VALIDATION_ERROR");
  }
  assert.equal((await call(`${endpoint}/not-an-id`, { method: "PATCH", cookie: cookies.admin, body: validBody })).status, 400);
  assert.equal((await call(`${endpoint}/2147483647`, { method: "PATCH", cookie: cookies.admin, body: validBody })).status, 404);
  assert.equal((await call(`${endpoint}/not-an-id`, { method: "DELETE", cookie: cookies.admin })).status, 400);
  assert.equal((await call(`${endpoint}/2147483647`, { method: "DELETE", cookie: cookies.admin })).status, 404);

  const duplicate = await call(path, {
    method: "PATCH", cookie: cookies.admin,
    body: { name: `  ${other.result.json.name.toUpperCase()}  ` },
  });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.json.error.code, "INTEREST_ALREADY_EXISTS");

  const updated = await call(path, {
    method: "PATCH", cookie: cookies.admin,
    body: { name: `  Edited official ${run}  `, category: "  After  ", icon: "⚽" },
  });
  assert.equal(updated.status, 200, JSON.stringify(updated.json));
  assert.equal(updated.json.id, String(interestId));
  assert.equal(updated.json.name, `Edited official ${run}`);
  assert.equal(updated.json.category, "After");
  assert.equal(updated.json.icon, "⚽");
  assert.equal(updated.json.isCustom, false);
  assert.equal(updated.json.canDelete, false);
  assert.equal(updated.json.isActive, true);
  const selfRename = await call(path, {
    method: "PATCH", cookie: cookies.admin,
    body: { name: `EDITED OFFICIAL ${run}` },
  });
  assert.equal(selfRename.status, 200, JSON.stringify(selfRename.json));
  assert.equal(selfRename.json.name, `EDITED OFFICIAL ${run}`);
  assert.equal(selfRename.json.category, "After");
  assert.equal(selfRename.json.icon, "⚽");
  const stored = await prisma.interest.findUniqueOrThrow({ where: { interestId } });
  assert.equal(stored.interestName, `EDITED OFFICIAL ${run}`);
  assert.equal(stored.interestCategory, "After");
  assert.equal(stored.icon, "⚽");

  await prisma.studentInterest.create({ data: { studentId: users.studentA.userId, interestId } });
  const inUse = await call(path, { method: "DELETE", cookie: cookies.admin });
  assert.equal(inUse.status, 409);
  assert.equal(inUse.json.error.code, "INTEREST_IN_USE");
  await prisma.studentInterest.deleteMany({ where: { studentId: users.studentA.userId, interestId } });
  assert.equal((await call(path, { method: "DELETE", cookie: cookies.admin })).status, 204);
  assert.equal(await prisma.interest.findUnique({ where: { interestId } }), null);
  assert.equal((await call(path, { method: "DELETE", cookie: cookies.admin })).status, 404);
});

test("Pair A interest catalog and student selections", async (t) => {
  await t.test("interest lists require authentication and allow supported roles", async () => {
    const unauthenticated = await call("/api/interests");
    assert.equal(unauthenticated.status, 401);

    const studentList = await call("/api/interests", {
      cookie: cookies.studentA,
    });
    assert.equal(studentList.status, 200, JSON.stringify(studentList.json));

    const adminList = await call("/api/interests", { cookie: cookies.admin });
    assert.equal(adminList.status, 200, JSON.stringify(adminList.json));
  });

  const inUse = await createInterest(cookies.studentA, "in-use");
  const deletable = await createInterest(cookies.studentA, "deletable");
  const otherOwned = await createInterest(cookies.studentB, "other-owned");

  await t.test("custom interest creation validates and prevents case-insensitive duplicates", async () => {
    const duplicate = await call("/api/interests/custom", {
      method: "POST",
      cookie: cookies.studentA,
      body: {
        name: inUse.result.json.name.toUpperCase(),
        category: "Duplicate",
      },
    });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.json.error.code, "INTEREST_ALREADY_EXISTS");

    const invalidName = await call("/api/interests/custom", {
      method: "POST",
      cookie: cookies.studentA,
      body: { name: "x", category: "test" },
    });
    assert.equal(invalidName.status, 400);
    assert.equal(invalidName.json.error.code, "INVALID_INTEREST_NAME");

    const invalidCategory = await call("/api/interests/custom", {
      method: "POST",
      cookie: cookies.studentA,
      body: { name: `Invalid Category ${run}`, category: "x".repeat(101) },
    });
    assert.equal(invalidCategory.status, 400);
    assert.equal(invalidCategory.json.error.code, "INVALID_INTEREST_CATEGORY");
  });

  await t.test("selected interests validate, replace and complete onboarding", async () => {
    const initiallySelected = await call("/api/profile/me/interests", {
      cookie: cookies.studentA,
    });
    assert.equal(initiallySelected.status, 200);
    assert.deepEqual(initiallySelected.json.interestIds, []);

    const empty = await call("/api/profile/me/interests", {
      method: "PUT",
      cookie: cookies.studentA,
      body: { interestIds: [] },
    });
    assert.equal(empty.status, 400);
    assert.equal(empty.json.error.code, "INTEREST_REQUIRED");

    const unknown = await call("/api/profile/me/interests", {
      method: "PUT",
      cookie: cookies.studentA,
      body: { interestIds: [2147483647] },
    });
    assert.equal(unknown.status, 400);
    assert.equal(unknown.json.error.code, "UNKNOWN_INTEREST");

    const duplicate = await call("/api/profile/me/interests", {
      method: "PUT",
      cookie: cookies.studentA,
      body: { interestIds: [inUse.id, inUse.id] },
    });
    assert.equal(duplicate.status, 400);
    assert.equal(duplicate.json.error.code, "VALIDATION_ERROR");

    const saved = await call("/api/profile/me/interests", {
      method: "PUT",
      cookie: cookies.studentA,
      body: { interestIds: [inUse.id, deletable.id] },
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.json));
    assert.equal(saved.json.onboardingComplete, true);

    const replaced = await call("/api/profile/me/interests", {
      method: "PUT",
      cookie: cookies.studentA,
      body: { interestIds: [inUse.id] },
    });
    assert.deepEqual(replaced.json.interestIds, [String(inUse.id)]);

    const selected = await call("/api/profile/me/interests", {
      cookie: cookies.studentA,
    });
    assert.deepEqual(selected.json.interestIds, [String(inUse.id)]);

    const student = await prisma.student.findUnique({
      where: { userId: users.studentA.userId },
      select: { onboardingCompletedAt: true },
    });
    assert.ok(student.onboardingCompletedAt);
  });

  await t.test("custom interest deletion enforces ownership and usage", async () => {
    const deleted = await call(`/api/interests/custom/${deletable.id}`, {
      method: "DELETE",
      cookie: cookies.studentA,
    });
    assert.equal(deleted.status, 204);

    const forbidden = await call(`/api/interests/custom/${otherOwned.id}`, {
      method: "DELETE",
      cookie: cookies.studentA,
    });
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.json.error.code, "INTEREST_DELETE_FORBIDDEN");

    const used = await call(`/api/interests/custom/${inUse.id}`, {
      method: "DELETE",
      cookie: cookies.studentA,
    });
    assert.equal(used.status, 409);
    assert.equal(used.json.error.code, "INTEREST_IN_USE");

    const invalid = await call("/api/interests/custom/not-an-id", {
      method: "DELETE",
      cookie: cookies.studentA,
    });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.json.error.code, "INVALID_INTEREST_ID");
  });
});

test("admin venue availability keeps referenced outings", async () => {
  const created = await call("/api/admin/venues", {
    method: "POST", cookie: cookies.admin,
    body: { name: `Deletion venue ${run}`, address: `Address ${run}` },
  });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const venueId = Number(created.json.id);
  createdVenueIds.push(venueId);
  const path = `/api/admin/venues/${venueId}/availability`;
  const toggle = (url, cookie, isActive) => call(url, { method: "PATCH", cookie, body: { isActive } });
  assert.equal((await toggle(path, cookies.studentA, false)).status, 403);
  assert.equal((await toggle(path, undefined, false)).status, 401);
  assert.equal((await toggle("/api/admin/venues/abc/availability", cookies.admin, false)).status, 400);
  assert.equal((await toggle("/api/admin/venues/2147483647/availability", cookies.admin, false)).status, 404);
  const interest = await createInterest(cookies.studentA, "deletion");
  const outing = await prisma.outing.create({
    data: {
      hostStudentId: users.studentA.userId, venueId, interestId: interest.id,
      title: `Venue history ${run}`, description: "Retain the venue used by this outing",
      startAt: new Date(Date.now() + 86_400_000),
      endAt: new Date(Date.now() + 90_000_000), capacity: 5,
    },
  });
  createdOutingIds.push(outing.outingId);
  assert.equal((await toggle(path, cookies.admin, false)).status, 200);
  assert.equal((await prisma.outing.count({ where: { outingId: outing.outingId } })), 1);
  assert.equal((await call("/api/venues", { cookie: cookies.studentA })).json.venues.some(
    (item) => item.id === String(venueId)), false);
  assert.equal((await call("/api/admin/venues", { cookie: cookies.admin })).json.venues.find(
    (item) => item.id === String(venueId)).isActive, false);
  await assert.rejects(prisma.outing.create({ data: {
    hostStudentId: users.studentA.userId, venueId, interestId: interest.id,
    title: "Inactive venue should fail", description: "Not selectable",
    startAt: new Date(Date.now() + 86_400_000),
    endAt: new Date(Date.now() + 90_000_000), capacity: 5,
  } }), /Venue is not available/);
  assert.equal((await toggle(path, cookies.admin, true)).status, 200);
  await prisma.outing.delete({ where: { outingId: outing.outingId } });
  createdOutingIds.pop();
  assert.ok(openApiDocument.paths["/api/admin/venues/{id}/availability"].patch);
});

test("administrator edits and permanently deletes unreferenced venues", async () => {
  const endpoint = "/api/admin/venues";
  assert.ok(openApiDocument.paths["/api/admin/venues/{id}"].patch);
  assert.ok(openApiDocument.paths["/api/admin/venues/{id}"].delete);
  const created = await call(endpoint, {
    method: "POST", cookie: cookies.admin,
    body: {
      name: `Editable venue ${run}`, generalArea: "Before area",
      address: `Before address ${run}`, locationLink: "https://maps.example.test/before",
    },
  });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const venueId = Number(created.json.id);
  createdVenueIds.push(venueId);
  const path = `${endpoint}/${venueId}`;
  const second = await call(endpoint, {
    method: "POST", cookie: cookies.admin,
    body: { name: `Second venue ${run}`, address: `Second address ${run}` },
  });
  assert.equal(second.status, 201, JSON.stringify(second.json));
  const secondId = Number(second.json.id);
  createdVenueIds.push(secondId);
  const secondPath = `${endpoint}/${secondId}`;

  const validBody = { name: `Valid venue ${run}`, address: `Valid address ${run}` };
  assert.equal((await call(path, { method: "PATCH", body: validBody })).status, 401);
  assert.equal((await call(path, { method: "PATCH", cookie: cookies.studentA, body: validBody })).status, 403);
  assert.equal((await call(path, { method: "PATCH", cookie: cookies.moderator, body: validBody })).status, 403);
  assert.equal((await call(path, { method: "DELETE" })).status, 401);
  assert.equal((await call(path, { method: "DELETE", cookie: cookies.studentA })).status, 403);
  assert.equal((await call(`${endpoint}/not-an-id`, { method: "PATCH", cookie: cookies.admin, body: validBody })).status, 400);
  assert.equal((await call(`${endpoint}/2147483647`, { method: "PATCH", cookie: cookies.admin, body: validBody })).status, 404);
  assert.equal((await call(`${endpoint}/not-an-id`, { method: "DELETE", cookie: cookies.admin })).status, 400);
  assert.equal((await call(`${endpoint}/2147483647`, { method: "DELETE", cookie: cookies.admin })).status, 404);
  for (const invalid of [
    {},
    { name: `No address ${run}` },
    { name: `Bad link ${run}`, address: `Bad link address ${run}`, locationLink: "ftp://example.test/place" },
  ]) {
    const result = await call(path, { method: "PATCH", cookie: cookies.admin, body: invalid });
    assert.equal(result.status, 400, JSON.stringify(invalid));
  }
  const duplicate = await call(path, {
    method: "PATCH", cookie: cookies.admin,
    body: { name: `  ${second.json.name.toUpperCase()}  `, address: ` ${second.json.address.toUpperCase()} ` },
  });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.json.error.code, "VENUE_ALREADY_EXISTS");

  const updated = await call(path, {
    method: "PATCH", cookie: cookies.admin,
    body: {
      name: `  Edited venue ${run}  `, generalArea: "  After area  ",
      address: `  After address ${run}  `, locationLink: "https://maps.example.test/after",
    },
  });
  assert.equal(updated.status, 200, JSON.stringify(updated.json));
  assert.equal(updated.json.id, String(venueId));
  assert.equal(updated.json.name, `Edited venue ${run}`);
  assert.equal(updated.json.generalArea, "After area");
  assert.equal(updated.json.address, `After address ${run}`);
  assert.equal(updated.json.locationLink, "https://maps.example.test/after");
  assert.equal(updated.json.isActive, true);
  assert.ok(updated.json.createdAt);
  const stored = await prisma.venue.findUniqueOrThrow({ where: { venueId } });
  assert.equal(stored.venueName, `Edited venue ${run}`);
  assert.equal(stored.generalArea, "After area");
  assert.equal(stored.address, `After address ${run}`);
  assert.equal(stored.locationLink, "https://maps.example.test/after");

  const interest = await createInterest(cookies.studentA, "venue-edit-delete");
  const outing = await prisma.outing.create({
    data: {
      hostStudentId: users.studentA.userId, venueId, interestId: interest.id,
      title: `Edited venue history ${run}`, description: "Retain the venue used by this outing",
      startAt: new Date(Date.now() + 86_400_000),
      endAt: new Date(Date.now() + 90_000_000), capacity: 5,
    },
  });
  createdOutingIds.push(outing.outingId);
  const inUse = await call(path, { method: "DELETE", cookie: cookies.admin });
  assert.equal(inUse.status, 409);
  assert.equal(inUse.json.error.code, "VENUE_IN_USE");
  await prisma.outing.delete({ where: { outingId: outing.outingId } });
  createdOutingIds.pop();
  assert.equal((await call(secondPath, { method: "DELETE", cookie: cookies.admin })).status, 204);
  assert.equal((await call(secondPath, { method: "DELETE", cookie: cookies.admin })).status, 404);
  assert.equal((await call(path, { method: "DELETE", cookie: cookies.admin })).status, 204);
  assert.equal(await prisma.venue.findUnique({ where: { venueId } }), null);
  assert.equal((await call(path, { method: "DELETE", cookie: cookies.admin })).status, 404);
});

test("Pair A student and administrator venue catalog", async (t) => {
  const unauthenticated = await call("/api/venues");
  assert.equal(unauthenticated.status, 401);

  const name = `River Hall ${run}`;
  const area = `Garden District ${run}`;
  const address = `17 Cypress Avenue ${run}`;
  const created = await call("/api/venues", {
    method: "POST",
    cookie: cookies.studentA,
    body: {
      name,
      generalArea: area,
      address,
      locationLink: "https://maps.example.test/river-hall",
    },
  });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const studentVenueId = Number(created.json.id);
  createdVenueIds.push(studentVenueId);

  await t.test("student venue is stored with its creator and is searchable", async () => {
    const stored = await prisma.venue.findUnique({
      where: { venueId: studentVenueId },
      select: { createdByStudentId: true, createdByAdminId: true, createdAt: true },
    });
    assert.equal(stored.createdByStudentId, users.studentA.userId);
    assert.equal(stored.createdByAdminId, null);
    assert.ok(stored.createdAt instanceof Date);

    const list = await call("/api/venues", { cookie: cookies.studentA });
    assert.equal(list.status, 200, JSON.stringify(list.json));
    assert.ok(list.json.venues.some((venue) => venue.id === created.json.id));

    // Exact addresses are private in student venue searches; only the admin
    // catalog may search by that field.
    for (const search of ["RIVER HALL", "garden district"]) {
      const result = await call(`/api/venues?search=${encodeURIComponent(search)}`, {
        cookie: cookies.studentA,
      });
      assert.equal(result.status, 200, JSON.stringify(result.json));
      assert.ok(result.json.venues.some((venue) => venue.id === created.json.id));
    }
    const privateAddress = await call("/api/venues?search=CYPRESS%20AVENUE", {
      cookie: cookies.studentA,
    });
    assert.ok(!privateAddress.json.venues.some((venue) => venue.id === created.json.id));
    const adminSearch = await call("/api/admin/venues?search=CYPRESS%20AVENUE", {
      cookie: cookies.admin,
    });
    assert.ok(adminSearch.json.venues.some((venue) => venue.id === created.json.id));
    const moderationList = await call(`/api/moderation/venues?search=${encodeURIComponent(name)}`, {
      cookie: cookies.moderator,
    });
    assert.equal(moderationList.status, 200, JSON.stringify(moderationList.json));
    const moderatedVenue = moderationList.json.venues.find((venue) => venue.id === created.json.id);
    assert.ok(moderatedVenue);
    assert.equal(moderatedVenue.createdByName, users.studentA.fullName);
  });

  await t.test("venue validation rejects duplicates and invalid links", async () => {
    const duplicate = await call("/api/venues", {
      method: "POST",
      cookie: cookies.studentA,
      body: { name: name.toUpperCase(), address: address.toUpperCase() },
    });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.json.error.code, "VENUE_ALREADY_EXISTS");

    const invalidLink = await call("/api/venues", {
      method: "POST",
      cookie: cookies.studentA,
      body: {
        name: `Invalid Link Venue ${run}`,
        address: `Invalid Link Address ${run}`,
        locationLink: "ftp://example.test/place",
      },
    });
    assert.equal(invalidLink.status, 400);
    assert.equal(invalidLink.json.error.code, "INVALID_LOCATION_LINK");
  });

  await t.test("administrator lists and creates venues with admin ownership", async () => {
    const list = await call("/api/admin/venues", { cookie: cookies.admin });
    assert.equal(list.status, 200, JSON.stringify(list.json));
    assert.ok(list.json.venues.some((venue) => venue.id === created.json.id));

    const adminCreated = await call("/api/admin/venues", {
      method: "POST",
      cookie: cookies.admin,
      body: {
        name: `Admin Venue ${run}`,
        generalArea: `Admin Area ${run}`,
        address: `Admin Address ${run}`,
      },
    });
    assert.equal(adminCreated.status, 201, JSON.stringify(adminCreated.json));
    const adminVenueId = Number(adminCreated.json.id);
    createdVenueIds.push(adminVenueId);

    const stored = await prisma.venue.findUnique({
      where: { venueId: adminVenueId },
      select: { createdByStudentId: true, createdByAdminId: true, createdAt: true },
    });
    assert.equal(stored.createdByStudentId, null);
    assert.equal(stored.createdByAdminId, users.admin.userId);
    assert.ok(stored.createdAt instanceof Date);
  });
});
