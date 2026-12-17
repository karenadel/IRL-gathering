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
    "Outings tests require a distinct TEST_DATABASE_URL and TEST_DATABASE_ISOLATED=yes",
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

const run = `${Date.now().toString(36)}-${process.pid}`;
const password = "CorrectHorse!2345";
const students = {};
const cookies = {};
const interests = {};
const venues = {};
const createdUserIds = [];
const createdInterestIds = [];
const createdVenueIds = [];
const createdOutingIds = [];
let server;
let baseUrl;

const minutesFromNow = (minutes) => new Date(Date.now() + minutes * 60_000);

async function createStudent(suffix, { gender, academicYear, budgetPreference }) {
  const passwordHash = await bcrypt.hash(password, 4);
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        fullName: `Outings Student ${suffix} ${run}`,
        email: `outings.${suffix}.${run}@eng-st.cu.edu.eg`,
        passwordHash,
        contact: "+201000000092",
        gender,
        role: "student",
        emailVerifiedAt: new Date(),
      },
    });
    await tx.student.create({
      data: {
        userId: created.userId,
        academicYear,
        budgetPreference,
        onboardingCompletedAt: new Date(),
      },
    });
    return created;
  });
  createdUserIds.push(user.userId);
  return user;
}

async function call(
  path,
  { method = "GET", body, cookie, formData } = {},
) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;
  if (method !== "GET") headers.Origin = baseUrl;

  const response = await fetch(new URL(path, baseUrl), {
    method,
    headers,
    body:
      formData ?? (body === undefined ? undefined : JSON.stringify(body)),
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

async function seedOuting({
  title,
  hostStudentId = students.host.userId,
  interestId = interests.primary,
  venueId = venues.primary,
  startAt = minutesFromNow(24 * 60),
  endAt,
  budgetPerPerson = 20,
  capacity = 6,
  audienceGender = "all",
  minAcademicYear = null,
  maxAcademicYear = null,
  status = "open",
  imageUrl = null,
}) {
  const outing = await prisma.outing.create({
    data: {
      hostStudentId,
      interestId,
      venueId,
      title,
      description: `Description for ${title}`,
      imageUrl,
      startAt,
      endAt: endAt ?? new Date(startAt.getTime() + 60 * 60_000),
      budgetPerPerson,
      capacity,
      audienceGender,
      minAcademicYear,
      maxAcademicYear,
      status,
    },
  });
  createdOutingIds.push(outing.outingId);
  return outing;
}

function createBody(overrides = {}) {
  return {
    title: `Created Outing ${run}`,
    description: "A complete outing created through the HTTP API",
    interestId: interests.primary,
    venueId: venues.primary,
    startAt: minutesFromNow(2 * 24 * 60).toISOString(),
    endAt: minutesFromNow(2 * 24 * 60 + 90).toISOString(),
    budgetPerPerson: 25,
    capacity: 8,
    audienceGender: "all",
    minAcademicYear: null,
    maxAcademicYear: null,
    ...overrides,
  };
}

async function block(blockingUserId, blockedUserId) {
  await prisma.userBlock.create({
    data: { blockingUserId, blockedUserId },
  });
}

async function unblock(blockingUserId, blockedUserId) {
  await prisma.userBlock.deleteMany({
    where: { blockingUserId, blockedUserId },
  });
}

before(async () => {
  students.host = await createStudent("host", {
    gender: "female",
    academicYear: 2,
    budgetPreference: null,
  });
  students.viewer = await createStudent("viewer", {
    gender: "female",
    academicYear: 2,
    budgetPreference: 50,
  });
  students.other = await createStudent("other", {
    gender: "male",
    academicYear: 4,
    budgetPreference: 100,
  });
  students.noInterests = await createStudent("no-interests", {
    gender: "female",
    academicYear: 1,
    budgetPreference: 20,
  });

  const primaryInterest = await prisma.interest.create({
    data: {
      interestName: `Outings Primary ${run}`,
      interestCategory: "Testing",
      isCustom: true,
      createdByStudentId: students.host.userId,
    },
  });
  const secondaryInterest = await prisma.interest.create({
    data: {
      interestName: `Outings Secondary ${run}`,
      interestCategory: "Testing",
      isCustom: true,
      createdByStudentId: students.other.userId,
    },
  });
  interests.primary = primaryInterest.interestId;
  interests.secondary = secondaryInterest.interestId;
  createdInterestIds.push(interests.primary, interests.secondary);

  await prisma.studentInterest.createMany({
    data: [
      { studentId: students.host.userId, interestId: interests.primary },
      { studentId: students.viewer.userId, interestId: interests.primary },
      { studentId: students.other.userId, interestId: interests.secondary },
    ],
  });

  const primaryVenue = await prisma.venue.create({
    data: {
      venueName: `Outings Hall ${run}`,
      generalArea: `Central Area ${run}`,
      address: `10 Test Street ${run}`,
      locationLink: "https://maps.example.test/outings-hall",
      createdByStudentId: students.host.userId,
      createdAt: new Date(),
    },
  });
  const secondaryVenue = await prisma.venue.create({
    data: {
      venueName: `Outings Garden ${run}`,
      generalArea: `Garden Area ${run}`,
      address: `20 Garden Road ${run}`,
      locationLink: "https://maps.example.test/outings-garden",
      createdByStudentId: students.other.userId,
      createdAt: new Date(),
    },
  });
  venues.primary = primaryVenue.venueId;
  venues.secondary = secondaryVenue.venueId;
  createdVenueIds.push(venues.primary, venues.secondary);

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  cookies.host = await login(students.host);
  cookies.viewer = await login(students.viewer);
  cookies.other = await login(students.other);
  cookies.noInterests = await login(students.noInterests);
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));

  if (createdUserIds.length > 0) {
    await prisma.$transaction(async (tx) => {
      await tx.userBlock.deleteMany({
        where: {
          OR: [
            { blockingUserId: { in: createdUserIds } },
            { blockedUserId: { in: createdUserIds } },
          ],
        },
      });
      await tx.participation.deleteMany({
        where: { outingId: { in: createdOutingIds } },
      });
      await tx.savedOuting.deleteMany({
        where: { outingId: { in: createdOutingIds } },
      });
      await tx.review.deleteMany({
        where: { outingId: { in: createdOutingIds } },
      });
      await tx.outing.deleteMany({
        where: { outingId: { in: createdOutingIds } },
      });
      await tx.studentInterest.deleteMany({
        where: {
          OR: [
            { studentId: { in: createdUserIds } },
            { interestId: { in: createdInterestIds } },
          ],
        },
      });
      await tx.venue.deleteMany({
        where: { venueId: { in: createdVenueIds } },
      });
      await tx.interest.deleteMany({
        where: { interestId: { in: createdInterestIds } },
      });
      await tx.session.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await tx.student.deleteMany({
        where: { userId: { in: createdUserIds } },
      });
      await tx.user.deleteMany({ where: { userId: { in: createdUserIds } } });
    });
  }
  await prisma.$disconnect();
});

test("Host privacy, fixed gender and pending request notifications", async () => {
  const own = await seedOuting({ title: `Own opposite audience ${run}`, audienceGender: "male", minAcademicYear: 4, maxAcademicYear: 5 });
  const discovery = await call(`/api/outings?search=${encodeURIComponent(own.title)}`, { cookie: cookies.host });
  assert.equal(discovery.status, 200);
  assert.ok(discovery.json.outings.some(row => row.id === String(own.outingId)));
  const saved = await call(`/api/outings/${own.outingId}/save`, { method: "PUT", cookie: cookies.host });
  assert.equal(saved.status, 200);
  const reminder = await call(`/api/outings/${own.outingId}/save/reminder`, { method: "PATCH", cookie: cookies.host, body: { enabled: true } });
  assert.equal(reminder.status, 200);
  assert.equal(reminder.json.reminderEnabled, true);
  const reloaded = await call(`/api/outings/${own.outingId}`, { cookie: cookies.host });
  assert.equal(reloaded.json.reminderEnabled, true);
  const other = await call(`/api/outings?search=${encodeURIComponent(own.title)}`, { cookie: cookies.viewer });
  assert.equal(other.json.outings.length, 0);
  const genderChange = await call("/api/profile/me", { method: "PATCH", cookie: cookies.host, body: { gender: "male" } });
  assert.equal(genderChange.status, 400);
  assert.equal((await prisma.user.findUnique({ where: { userId: students.host.userId } })).gender, "female");
  const request = await prisma.participation.create({ data: { studentId: students.other.userId, outingId: own.outingId, joinStatus: "pending" } });
  const events = await call("/api/outings/participation/notifications", { cookie: cookies.host });
  assert.equal(events.status, 200);
  assert.ok(events.json.notifications.some(row => row.href.endsWith(`requests=${own.outingId}`)));
  const unrelated = await call("/api/outings/participation/notifications", { cookie: cookies.viewer });
  assert.equal(unrelated.json.notifications.length, 0);
  const rejected = await call(`/api/outings/${own.outingId}/participation/${students.other.userId}/reject`, { method: "PATCH", cookie: cookies.host });
  assert.equal(rejected.status, 200);
  const rejectionEvents = await call("/api/outings/participation/notifications", { cookie: cookies.other });
  const rejectionEvent = rejectionEvents.json.notifications.find(row => row.kind === "join_rejected");
  assert.ok(rejectionEvent);
  assert.equal(rejectionEvent.href, `/student/outings/${own.outingId}`);
  const rejectedDetail = await call(`/api/outings/${own.outingId}`, { cookie: cookies.other });
  assert.equal(rejectedDetail.json.myJoinStatus, "rejected");
  const reapplied = await call(`/api/outings/${own.outingId}/participation`, { method: "POST", cookie: cookies.other });
  assert.equal(reapplied.status, 201);
  const afterReapply = await call("/api/outings/participation/notifications", { cookie: cookies.other });
  assert.equal(afterReapply.json.notifications.some(row => row.id === rejectionEvent.id), false);
  const approved = await call(`/api/outings/${own.outingId}/participation/${students.other.userId}/approve`, { method: "PATCH", cookie: cookies.host });
  assert.equal(approved.status, 200);
  const acceptedEvents = await call("/api/outings/participation/notifications", { cookie: cookies.other });
  const acceptedEvent = acceptedEvents.json.notifications.find(row => row.kind === "join_accepted");
  assert.ok(acceptedEvent, "Stored procedure approval must stamp a decision and notify its student");
  const repeated = await call("/api/outings/participation/notifications", { cookie: cookies.other });
  assert.equal(repeated.json.notifications.find(row => row.kind === "join_accepted").id, acceptedEvent.id);
  const acceptedDetail = await call(`/api/outings/${own.outingId}`, { cookie: cookies.other });
  assert.equal(acceptedDetail.json.myJoinStatus, "accepted");
  const hostAfterDecision = await call("/api/outings/participation/notifications", { cookie: cookies.host });
  assert.equal(hostAfterDecision.json.notifications.some(row => row.kind === "join_accepted"), false);
  await prisma.participation.delete({ where: { studentId_outingId: { studentId: request.studentId, outingId: own.outingId } } });
});

test("Pair A outing endpoints", async (t) => {
  await t.test("image upload rejects missing and invalid image input", async () => {
    const missing = await call("/api/outings/image", {
      method: "POST",
      cookie: cookies.host,
    });
    assert.equal(missing.status, 400);
    assert.equal(missing.json.error.code, "IMAGE_REQUIRED");

    const formData = new FormData();
    formData.append(
      "image",
      new Blob(["not an image"], { type: "text/plain" }),
      "not-image.txt",
    );
    const invalid = await call("/api/outings/image", {
      method: "POST",
      cookie: cookies.host,
      formData,
    });
    assert.equal(invalid.status, 400, JSON.stringify(invalid.json));
    assert.equal(invalid.json.error.code, "INVALID_IMAGE_TYPE");
  });

  await t.test("create outing authenticates and validates all core fields", async () => {
    const unauthenticated = await call("/api/outings", {
      method: "POST",
      body: createBody(),
    });
    assert.equal(unauthenticated.status, 401);

    const created = await call("/api/outings", {
      method: "POST",
      cookie: cookies.host,
      body: createBody(),
    });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    assert.equal(typeof created.json.id, "string");
    assert.equal(created.json.status, "open");
    const createdId = Number(created.json.id);
    createdOutingIds.push(createdId);
    const stored = await prisma.outing.findUnique({ where: { outingId: createdId } });
    assert.equal(stored.hostStudentId, students.host.userId);

    const cases = [
      [createBody({ interestId: 2147483647 }), "UNKNOWN_INTEREST"],
      [createBody({ venueId: 2147483647 }), "UNKNOWN_VENUE"],
      [createBody({ title: undefined }), "VALIDATION_ERROR"],
      [createBody({ description: undefined }), "VALIDATION_ERROR"],
      [createBody({ imageUrl: "ftp://example.test/image" }), "INVALID_IMAGE_URL"],
      [
        createBody({ startAt: minutesFromNow(-60).toISOString() }),
        "VALIDATION_ERROR",
      ],
      [
        createBody({
          startAt: minutesFromNow(180).toISOString(),
          endAt: minutesFromNow(120).toISOString(),
        }),
        "VALIDATION_ERROR",
      ],
      [createBody({ capacity: 0 }), "VALIDATION_ERROR"],
      [createBody({ budgetPerPerson: true }), "VALIDATION_ERROR"],
    ];
    for (const [body, code] of cases) {
      const result = await call("/api/outings", {
        method: "POST",
        cookie: cookies.host,
        body,
      });
      assert.equal(result.status, 400, JSON.stringify(result.json));
      assert.equal(result.json.error.code, code);
    }

    const free = await call("/api/outings", {
      method: "POST",
      cookie: cookies.host,
      body: createBody({ title: `Free Outing ${run}`, budgetPerPerson: 0 }),
    });
    assert.equal(free.status, 201, JSON.stringify(free.json));
    createdOutingIds.push(Number(free.json.id));
  });

  await t.test("recommendations apply interest, host, budget and eligibility rules", async () => {
    const near = await seedOuting({
      title: `Recommendation Near ${run}`,
      startAt: minutesFromNow(10),
      budgetPerPerson: 30,
    });
    const free = await seedOuting({
      title: `Recommendation Free ${run}`,
      startAt: minutesFromNow(20),
      budgetPerPerson: null,
    });
    const highBudget = await seedOuting({
      title: `Recommendation Expensive ${run}`,
      startAt: minutesFromNow(12),
      budgetPerPerson: 80,
    });
    const wrongInterest = await seedOuting({
      title: `Recommendation Wrong Interest ${run}`,
      interestId: interests.secondary,
      startAt: minutesFromNow(13),
      budgetPerPerson: 10,
    });
    const own = await seedOuting({
      title: `Recommendation Own ${run}`,
      hostStudentId: students.viewer.userId,
      startAt: minutesFromNow(14),
      budgetPerPerson: 10,
    });
    const wrongGender = await seedOuting({
      title: `Recommendation Gender ${run}`,
      startAt: minutesFromNow(15),
      budgetPerPerson: 10,
      audienceGender: "male",
    });
    const wrongYear = await seedOuting({
      title: `Recommendation Year ${run}`,
      startAt: minutesFromNow(16),
      budgetPerPerson: 10,
      minAcademicYear: 3,
      maxAcademicYear: 5,
    });
    const blocked = await seedOuting({
      title: `Recommendation Blocked ${run}`,
      hostStudentId: students.other.userId,
      startAt: minutesFromNow(17),
      budgetPerPerson: 10,
    });
    await block(students.other.userId, students.viewer.userId);

    const result = await call("/api/outings/recommended", {
      cookie: cookies.viewer,
    });
    assert.equal(result.status, 200, JSON.stringify(result.json));
    assert.ok(Array.isArray(result.json.recommendations));
    assert.equal(result.json.pagination.page, 1);
    assert.equal(result.json.pagination.pageSize, 20);
    assert.equal(typeof result.json.pagination.total, "number");
    assert.equal(typeof result.json.pagination.totalPages, "number");
    assert.ok(!Object.hasOwn(result.json.recommendations[0] ?? {}, "pagination"));
    const ids = result.json.recommendations.map((outing) => outing.id);
    assert.ok(ids.includes(String(near.outingId)));
    assert.ok(ids.includes(String(free.outingId)));
    assert.ok(ids.includes(String(own.outingId)));
    for (const outing of [highBudget, wrongInterest, wrongGender, wrongYear, blocked]) {
      assert.ok(!ids.includes(String(outing.outingId)));
    }
    const starts = result.json.recommendations.map((outing) => Date.parse(outing.startAt));
    assert.deepEqual(starts, [...starts].sort((a, b) => a - b));

    await unblock(students.other.userId, students.viewer.userId);

    const empty = await call("/api/outings/recommended?page=2", {
      cookie: cookies.noInterests,
    });
    assert.equal(empty.status, 200, JSON.stringify(empty.json));
    assert.deepEqual(empty.json, {
      recommendations: [],
      pagination: { page: 2, pageSize: 20, total: 0, totalPages: 0 },
    });

    const routeOrder = await call("/api/outings/recommended", {
      cookie: cookies.viewer,
    });
    assert.equal(routeOrder.status, 200);
  });

  await t.test("outing detail protects venue privacy and applies visibility", async () => {
    const outing = await seedOuting({
      title: `Detail Outing ${run}`,
      capacity: 4,
    });

    const invalid = await call("/api/outings/not-an-id", {
      cookie: cookies.viewer,
    });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.json.error.code, "VALIDATION_ERROR");

    const missing = await call("/api/outings/2147483647", {
      cookie: cookies.viewer,
    });
    assert.equal(missing.status, 404);
    assert.equal(missing.json.error.code, "OUTING_NOT_FOUND");

    const hostDetail = await call(`/api/outings/${outing.outingId}`, {
      cookie: cookies.host,
    });
    assert.equal(hostDetail.status, 200, JSON.stringify(hostDetail.json));
    assert.equal(hostDetail.json.venue.address, `10 Test Street ${run}`);
    assert.equal(
      hostDetail.json.venue.locationLink,
      "https://maps.example.test/outings-hall",
    );

    await prisma.participation.create({
      data: {
        studentId: students.viewer.userId,
        outingId: outing.outingId,
        joinStatus: "pending",
      },
    });
    const pending = await call(`/api/outings/${outing.outingId}`, {
      cookie: cookies.viewer,
    });
    assert.equal(pending.json.venue.address, null);
    assert.equal(pending.json.venue.locationLink, null);

    await prisma.participation.update({
      where: {
        studentId_outingId: {
          studentId: students.viewer.userId,
          outingId: outing.outingId,
        },
      },
      data: { joinStatus: "accepted" },
    });
    const approved = await call(`/api/outings/${outing.outingId}`, {
      cookie: cookies.viewer,
    });
    assert.equal(approved.json.venue.address, `10 Test Street ${run}`);
    assert.equal(approved.json.approvedParticipants, 1);
    assert.equal(approved.json.availablePlaces, 3);

    await block(students.viewer.userId, students.host.userId);
    const hiddenByBlock = await call(`/api/outings/${outing.outingId}`, {
      cookie: cookies.viewer,
    });
    assert.equal(hiddenByBlock.status, 404);
    await unblock(students.viewer.userId, students.host.userId);

    const restricted = await seedOuting({
      title: `Detail Restricted ${run}`,
      audienceGender: "male",
    });
    const hiddenByAudience = await call(`/api/outings/${restricted.outingId}`, {
      cookie: cookies.viewer,
    });
    assert.equal(hiddenByAudience.status, 404);
  });

  await t.test("hosted outings include all statuses, full venue and sorted dates", async () => {
    const completed = await seedOuting({
      title: `Mine Completed ${run}`,
      startAt: minutesFromNow(-300),
      endAt: minutesFromNow(-240),
      status: "completed",
    });
    const cancelled = await seedOuting({
      title: `Mine Cancelled ${run}`,
      startAt: minutesFromNow(300),
      status: "cancelled",
    });
    const open = await seedOuting({
      title: `Mine Open ${run}`,
      startAt: minutesFromNow(200),
    });

    const result = await call("/api/outings/mine", { cookie: cookies.host });
    assert.equal(result.status, 200, JSON.stringify(result.json));
    const selected = result.json.outings.filter((item) =>
      [completed, cancelled, open].some(
        (fixture) => item.id === String(fixture.outingId),
      ),
    );
    assert.deepEqual(
      selected.map((item) => item.id),
      [completed, open, cancelled].map((item) => String(item.outingId)),
    );
    assert.deepEqual(new Set(selected.map((item) => item.status)), new Set([
      "open",
      "cancelled",
      "completed",
    ]));
    for (const item of selected) {
      assert.equal(item.venue.address, `10 Test Street ${run}`);
      assert.equal(
        item.venue.locationLink,
        "https://maps.example.test/outings-hall",
      );
    }
  });

  await t.test("host updates only valid open future outings", async () => {
    const editable = await seedOuting({
      title: `Update Editable ${run}`,
      imageUrl: "https://example.test/original.jpg",
      startAt: minutesFromNow(500),
    });
    const updated = await call(`/api/outings/${editable.outingId}`, {
      method: "PATCH",
      cookie: cookies.host,
      body: { title: `Updated Title ${run}`, imageUrl: null },
    });
    assert.equal(updated.status, 200, JSON.stringify(updated.json));
    assert.equal(updated.json.id, String(editable.outingId));
    const stored = await prisma.outing.findUnique({
      where: { outingId: editable.outingId },
    });
    assert.equal(stored.title, `Updated Title ${run}`);
    assert.equal(stored.imageUrl, null);

    const forbidden = await call(`/api/outings/${editable.outingId}`, {
      method: "PATCH",
      cookie: cookies.viewer,
      body: { title: "Not allowed" },
    });
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.json.error.code, "OUTING_FORBIDDEN");

    const empty = await call(`/api/outings/${editable.outingId}`, {
      method: "PATCH",
      cookie: cookies.host,
      body: {},
    });
    assert.equal(empty.status, 400);
    const unknownField = await call(`/api/outings/${editable.outingId}`, {
      method: "PATCH",
      cookie: cookies.host,
      body: { status: "cancelled" },
    });
    assert.equal(unknownField.status, 400);

    const cancelled = await seedOuting({
      title: `Update Cancelled ${run}`,
      status: "cancelled",
    });
    const completed = await seedOuting({
      title: `Update Completed ${run}`,
      status: "completed",
    });
    const started = await seedOuting({
      title: `Update Started ${run}`,
      startAt: minutesFromNow(-30),
      endAt: minutesFromNow(30),
    });
    for (const fixture of [cancelled, completed, started]) {
      const result = await call(`/api/outings/${fixture.outingId}`, {
        method: "PATCH",
        cookie: cookies.host,
        body: { title: "Should fail" },
      });
      assert.equal(result.status, 409, JSON.stringify(result.json));
    }

    const unknownInterest = await call(`/api/outings/${editable.outingId}`, {
      method: "PATCH",
      cookie: cookies.host,
      body: { interestId: 2147483647 },
    });
    assert.equal(unknownInterest.status, 400);
    assert.equal(unknownInterest.json.error.code, "UNKNOWN_INTEREST");
    const unknownVenue = await call(`/api/outings/${editable.outingId}`, {
      method: "PATCH",
      cookie: cookies.host,
      body: { venueId: 2147483647 },
    });
    assert.equal(unknownVenue.status, 400);
    assert.equal(unknownVenue.json.error.code, "UNKNOWN_VENUE");

    const invalidDates = await call(`/api/outings/${editable.outingId}`, {
      method: "PATCH",
      cookie: cookies.host,
      body: { endAt: minutesFromNow(400).toISOString() },
    });
    assert.equal(invalidDates.status, 409);

    const invalidYears = await call(`/api/outings/${editable.outingId}`, {
      method: "PATCH",
      cookie: cookies.host,
      body: { minAcademicYear: 2 },
    });
    assert.equal(invalidYears.status, 400);

    const capacityFixture = await seedOuting({
      title: `Update Capacity ${run}`,
      capacity: 4,
    });
    await prisma.participation.createMany({
      data: [
        {
          studentId: students.viewer.userId,
          outingId: capacityFixture.outingId,
          joinStatus: "accepted",
        },
        {
          studentId: students.other.userId,
          outingId: capacityFixture.outingId,
          joinStatus: "accepted",
        },
      ],
    });
    const tooSmall = await call(`/api/outings/${capacityFixture.outingId}`, {
      method: "PATCH",
      cookie: cookies.host,
      body: { capacity: 1 },
    });
    assert.equal(tooSmall.status, 409);
  });

  await t.test("host cancellation enforces ownership, state and start time", async () => {
    const cancellable = await seedOuting({ title: `Cancel Success ${run}` });
    const cancelled = await call(`/api/outings/${cancellable.outingId}/cancel`, {
      method: "PATCH",
      cookie: cookies.host,
    });
    assert.equal(cancelled.status, 200, JSON.stringify(cancelled.json));
    assert.equal(cancelled.json.status, "cancelled");

    const nonHost = await seedOuting({ title: `Cancel Non Host ${run}` });
    const forbidden = await call(`/api/outings/${nonHost.outingId}/cancel`, {
      method: "PATCH",
      cookie: cookies.viewer,
    });
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.json.error.code, "OUTING_FORBIDDEN");

    const started = await seedOuting({
      title: `Cancel Started ${run}`,
      startAt: minutesFromNow(-10),
      endAt: minutesFromNow(50),
    });
    const tooLate = await call(`/api/outings/${started.outingId}/cancel`, {
      method: "PATCH",
      cookie: cookies.host,
    });
    assert.equal(tooLate.status, 409);

    const nonOpen = await seedOuting({
      title: `Cancel Non Open ${run}`,
      status: "completed",
    });
    const wrongState = await call(`/api/outings/${nonOpen.outingId}/cancel`, {
      method: "PATCH",
      cookie: cookies.host,
    });
    assert.equal(wrongState.status, 409);
  });

  await t.test("host completion enforces ownership, state and end time", async () => {
    const completable = await seedOuting({
      title: `Complete Success ${run}`,
      startAt: minutesFromNow(-120),
      endAt: minutesFromNow(-60),
    });
    const completed = await call(`/api/outings/${completable.outingId}/complete`, {
      method: "PATCH",
      cookie: cookies.host,
    });
    assert.equal(completed.status, 200, JSON.stringify(completed.json));
    assert.equal(completed.json.status, "completed");

    const nonHost = await seedOuting({
      title: `Complete Non Host ${run}`,
      startAt: minutesFromNow(-120),
      endAt: minutesFromNow(-60),
    });
    const forbidden = await call(`/api/outings/${nonHost.outingId}/complete`, {
      method: "PATCH",
      cookie: cookies.viewer,
    });
    assert.equal(forbidden.status, 403);

    const running = await seedOuting({
      title: `Complete Running ${run}`,
      startAt: minutesFromNow(-10),
      endAt: minutesFromNow(50),
    });
    const tooEarly = await call(`/api/outings/${running.outingId}/complete`, {
      method: "PATCH",
      cookie: cookies.host,
    });
    assert.equal(tooEarly.status, 409);

    const nonOpen = await seedOuting({
      title: `Complete Non Open ${run}`,
      startAt: minutesFromNow(-120),
      endAt: minutesFromNow(-60),
      status: "cancelled",
    });
    const wrongState = await call(`/api/outings/${nonOpen.outingId}/complete`, {
      method: "PATCH",
      cookie: cookies.host,
    });
    assert.equal(wrongState.status, 409);
  });

  await t.test("discovery filters, privacy, counts, sorting and pagination work", async () => {
    const prefix = `Discovery Core ${run}`;
    const near = await seedOuting({
      title: `${prefix} Near`,
      startAt: minutesFromNow(600),
      budgetPerPerson: 15,
      capacity: 5,
    });
    const far = await seedOuting({
      title: `${prefix} Far`,
      startAt: minutesFromNow(700),
      budgetPerPerson: 35,
      venueId: venues.secondary,
    });
    const differentInterest = await seedOuting({
      title: `${prefix} Different Interest`,
      interestId: interests.secondary,
      startAt: minutesFromNow(620),
      budgetPerPerson: 10,
    });
    const past = await seedOuting({
      title: `${prefix} Past`,
      startAt: minutesFromNow(-120),
      endAt: minutesFromNow(-60),
    });
    const closed = await seedOuting({
      title: `${prefix} Closed`,
      startAt: minutesFromNow(650),
      status: "cancelled",
    });
    const gender = await seedOuting({
      title: `${prefix} Gender`,
      startAt: minutesFromNow(660),
      audienceGender: "male",
    });
    const year = await seedOuting({
      title: `${prefix} Year`,
      startAt: minutesFromNow(670),
      minAcademicYear: 3,
      maxAcademicYear: 5,
    });
    await prisma.participation.createMany({
      data: [
        {
          studentId: students.other.userId,
          outingId: near.outingId,
          joinStatus: "accepted",
        },
        {
          studentId: students.viewer.userId,
          outingId: near.outingId,
          joinStatus: "pending",
        },
      ],
    });

    const discovered = await call(
      `/api/outings?search=${encodeURIComponent(prefix)}`,
      { cookie: cookies.viewer },
    );
    assert.equal(discovered.status, 200, JSON.stringify(discovered.json));
    const ids = discovered.json.outings.map((outing) => outing.id);
    assert.deepEqual(ids, [
      String(near.outingId),
      String(differentInterest.outingId),
      String(far.outingId),
    ]);
    for (const fixture of [past, closed, gender, year]) {
      assert.ok(!ids.includes(String(fixture.outingId)));
    }
    const nearDto = discovered.json.outings[0];
    assert.equal(nearDto.approvedParticipants, 1);
    assert.equal(nearDto.availablePlaces, 4);
    assert.equal(Object.hasOwn(nearDto.venue, "address"), false);
    assert.equal(Object.hasOwn(nearDto.venue, "locationLink"), false);
    assert.ok(Object.hasOwn(discovered.json, "pagination"));
    assert.equal(Object.hasOwn(nearDto, "pagination"), false);

    const interestFiltered = await call(
      `/api/outings?search=${encodeURIComponent(prefix)}&interestId=${interests.primary}`,
      { cookie: cookies.viewer },
    );
    assert.ok(
      interestFiltered.json.outings.every(
        (outing) => outing.interest.id === String(interests.primary),
      ),
    );
    assert.ok(
      !interestFiltered.json.outings.some(
        (outing) => outing.id === String(differentInterest.outingId),
      ),
    );

    const areaFiltered = await call(
      `/api/outings?search=${encodeURIComponent(prefix)}&area=${encodeURIComponent(`garden area ${run}`)}`,
      { cookie: cookies.viewer },
    );
    assert.deepEqual(areaFiltered.json.outings.map((outing) => outing.id), [
      String(far.outingId),
    ]);

    const budgetFiltered = await call(
      `/api/outings?search=${encodeURIComponent(prefix)}&interestId=${interests.primary}&maxBudget=20`,
      { cookie: cookies.viewer },
    );
    assert.deepEqual(budgetFiltered.json.outings.map((outing) => outing.id), [
      String(near.outingId),
    ]);

    const dateFiltered = await call(
      `/api/outings?search=${encodeURIComponent(prefix)}&interestId=${interests.primary}&startDate=${encodeURIComponent(minutesFromNow(550).toISOString())}&endDate=${encodeURIComponent(minutesFromNow(650).toISOString())}`,
      { cookie: cookies.viewer },
    );
    assert.deepEqual(dateFiltered.json.outings.map((outing) => outing.id), [
      String(near.outingId),
    ]);

    const blockFixture = await seedOuting({
      title: `Discovery Block ${run}`,
      hostStudentId: students.other.userId,
      startAt: minutesFromNow(680),
    });
    await block(students.viewer.userId, students.other.userId);
    const viewerBlocked = await call(
      `/api/outings?search=${encodeURIComponent(`Discovery Block ${run}`)}`,
      { cookie: cookies.viewer },
    );
    assert.equal(viewerBlocked.json.outings.length, 0);
    await unblock(students.viewer.userId, students.other.userId);
    await block(students.other.userId, students.viewer.userId);
    const hostBlocked = await call(
      `/api/outings?search=${encodeURIComponent(`Discovery Block ${run}`)}`,
      { cookie: cookies.viewer },
    );
    assert.equal(hostBlocked.json.outings.length, 0);
    await unblock(students.other.userId, students.viewer.userId);
    assert.ok(blockFixture.outingId);

    const pagePrefix = `Discovery Page ${run}`;
    for (let index = 0; index < 21; index += 1) {
      await seedOuting({
        title: `${pagePrefix} ${String(index).padStart(2, "0")}`,
        startAt: minutesFromNow(800 + index),
      });
    }
    const firstPage = await call(
      `/api/outings?search=${encodeURIComponent(pagePrefix)}`,
      { cookie: cookies.viewer },
    );
    assert.equal(firstPage.json.outings.length, 20);
    assert.deepEqual(firstPage.json.pagination, {
      page: 1,
      pageSize: 20,
      total: 21,
      totalPages: 2,
    });
    const secondPage = await call(
      `/api/outings?search=${encodeURIComponent(pagePrefix)}&page=2`,
      { cookie: cookies.viewer },
    );
    assert.equal(secondPage.json.outings.length, 1);
    assert.equal(secondPage.json.pagination.page, 2);
  });
});
