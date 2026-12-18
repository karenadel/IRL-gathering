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
    "Carpool creation tests require a distinct TEST_DATABASE_URL and TEST_DATABASE_ISOLATED=yes",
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
const createdUserIds = [];
const createdInterestIds = [];
const createdVenueIds = [];
const createdOutingIds = [];
let server;
let baseUrl;
let driver;
let secondDriver;
let driverCookie;
let secondDriverCookie;
let outingAId;
let outingBId;

const hoursFromNow = (hours) => new Date(Date.now() + hours * 3_600_000);

async function createStudent(suffix) {
  const passwordHash = await bcrypt.hash(password, 4);
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        fullName: `Carpool Student ${suffix} ${run}`,
        email: `carpool.${suffix}.${run}@eng-st.cu.edu.eg`,
        passwordHash,
        contact: "+201000000093",
        gender: "female",
        role: "student",
        emailVerifiedAt: new Date(),
      },
    });
    await tx.student.create({
      data: {
        userId: created.userId,
        academicYear: 3,
        budgetPreference: "250",
        onboardingCompletedAt: new Date(),
      },
    });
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
  driver = await createStudent("driver1");
  secondDriver = await createStudent("driver2");

  const interest = await prisma.interest.create({
    data: {
      interestName: `Carpool Test Interest ${run}`,
      interestCategory: "Outdoors",
      isCustom: true,
      createdByStudentId: driver.userId,
    },
  });
  createdInterestIds.push(interest.interestId);

  const venue = await prisma.venue.create({
    data: {
      venueName: `Carpool Test Venue ${run}`,
      generalArea: "Giza",
      address: `10 Carpool Street ${run}`,
      locationLink: "https://maps.example.test/carpool-venue",
      createdByStudentId: driver.userId,
      createdAt: new Date(),
    },
  });
  createdVenueIds.push(venue.venueId);

  const outingA = await prisma.outing.create({
    data: {
      hostStudentId: driver.userId,
      venueId: venue.venueId,
      interestId: interest.interestId,
      title: `Carpool Outing A ${run}`,
      description: "First carpool test outing",
      startAt: hoursFromNow(10),
      endAt: hoursFromNow(16),
      capacity: 10,
      status: "open",
      audienceGender: "all",
    },
  });
  createdOutingIds.push(outingA.outingId);
  outingAId = outingA.outingId;

  const outingB = await prisma.outing.create({
    data: {
      hostStudentId: driver.userId,
      venueId: venue.venueId,
      interestId: interest.interestId,
      title: `Carpool Outing B ${run}`,
      description: "Second carpool test outing",
      startAt: hoursFromNow(24),
      endAt: hoursFromNow(30),
      capacity: 10,
      status: "open",
      audienceGender: "all",
    },
  });
  createdOutingIds.push(outingB.outingId);
  outingBId = outingB.outingId;

  await prisma.participation.createMany({
    data: [
      { studentId: secondDriver.userId, outingId: outingAId, joinStatus: "accepted" },
      { studentId: secondDriver.userId, outingId: outingBId, joinStatus: "accepted" },
    ],
  });

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  driverCookie = await login(driver);
  secondDriverCookie = await login(secondDriver);
});

after(async () => {
  await new Promise((resolve) => (server ? server.close(resolve) : resolve()));
  await prisma.$transaction(async (tx) => {
    if (createdOutingIds.length > 0) {
      await tx.carpoolRequest.deleteMany({
        where: { ride: { outingId: { in: createdOutingIds } } },
      });
      await tx.carpoolRide.deleteMany({
        where: { outingId: { in: createdOutingIds } },
      });
      await tx.participation.deleteMany({
        where: { outingId: { in: createdOutingIds } },
      });
      await tx.outing.deleteMany({
        where: { outingId: { in: createdOutingIds } },
      });
    }
    if (createdVenueIds.length > 0) {
      await tx.venue.deleteMany({ where: { venueId: { in: createdVenueIds } } });
    }
    if (createdInterestIds.length > 0) {
      await tx.interest.deleteMany({
        where: { interestId: { in: createdInterestIds } },
      });
    }
    if (createdUserIds.length > 0) {
      await tx.session.deleteMany({ where: { userId: { in: createdUserIds } } });
      await tx.student.deleteMany({ where: { userId: { in: createdUserIds } } });
      await tx.user.deleteMany({ where: { userId: { in: createdUserIds } } });
    }
  });
  await prisma.$disconnect();
});

test("enforces one active (open or closed) carpool per user per outing while allowing replacement after cancel", async () => {
  const departureA1 = hoursFromNow(8).toISOString();

  // 1. User with no previous carpool can create one.
  const firstCreate = await call(`/api/outings/${outingAId}/carpool/rides`, {
    method: "POST",
    cookie: driverCookie,
    body: {
      departureAt: departureA1,
      departureArea: "Cairo University Main Gate",
      seatCapacity: 3,
    },
  });
  assert.equal(firstCreate.status, 201, JSON.stringify(firstCreate.json));
  assert.equal(firstCreate.json.rideStatus, "open");
  const firstRideId = firstCreate.json.id;

  // 2. User with an Open carpool cannot create another for the same outing.
  const duplicateWhileOpen = await call(`/api/outings/${outingAId}/carpool/rides`, {
    method: "POST",
    cookie: driverCookie,
    body: {
      departureAt: hoursFromNow(9).toISOString(),
      departureArea: "Dokki Square",
      seatCapacity: 2,
    },
  });
  assert.equal(duplicateWhileOpen.status, 409);
  assert.equal(duplicateWhileOpen.json?.error?.code, "RIDE_ALREADY_EXISTS");

  // 3. Closing the carpool still prevents creating a replacement.
  const closeRes = await call(
    `/api/outings/${outingAId}/carpool/rides/${firstRideId}/close`,
    { method: "PATCH", cookie: driverCookie },
  );
  assert.equal(closeRes.status, 200, JSON.stringify(closeRes.json));
  assert.equal(closeRes.json.rideStatus, "closed");

  const duplicateWhileClosed = await call(`/api/outings/${outingAId}/carpool/rides`, {
    method: "POST",
    cookie: driverCookie,
    body: {
      departureAt: hoursFromNow(9).toISOString(),
      departureArea: "Zamalek",
      seatCapacity: 2,
    },
  });
  assert.equal(duplicateWhileClosed.status, 409);
  assert.equal(duplicateWhileClosed.json?.error?.code, "RIDE_ALREADY_EXISTS");

  // 4. User can still create a carpool independently in another outing.
  const otherOutingCreate = await call(`/api/outings/${outingBId}/carpool/rides`, {
    method: "POST",
    cookie: driverCookie,
    body: {
      departureAt: hoursFromNow(22).toISOString(),
      departureArea: "Maadi",
      seatCapacity: 4,
    },
  });
  assert.equal(otherOutingCreate.status, 201, JSON.stringify(otherOutingCreate.json));

  // 5. Cancelling the Closed ride allows creating a replacement ride while preserving history.
  const cancelRes = await call(
    `/api/outings/${outingAId}/carpool/rides/${firstRideId}/cancel`,
    { method: "PATCH", cookie: driverCookie },
  );
  assert.equal(cancelRes.status, 200, JSON.stringify(cancelRes.json));
  assert.equal(cancelRes.json.rideStatus, "cancelled");

  const replacementCreate = await call(`/api/outings/${outingAId}/carpool/rides`, {
    method: "POST",
    cookie: driverCookie,
    body: {
      departureAt: hoursFromNow(9.5).toISOString(),
      departureArea: "New Cairo",
      seatCapacity: 3,
    },
  });
  assert.equal(replacementCreate.status, 201, JSON.stringify(replacementCreate.json));
  assert.equal(replacementCreate.json.rideStatus, "open");
  assert.notEqual(replacementCreate.json.id, firstRideId);

  // 6. Both the cancelled previous carpool and the replacement carpool remain preserved.
  const allOutingARides = await call(
    `/api/outings/${outingAId}/carpool/rides?status=all&page=1`,
    { cookie: driverCookie },
  );
  assert.equal(allOutingARides.status, 200);
  const driverRidesInA = allOutingARides.json.rides.filter(
    (ride) => ride.driver.id === String(driver.userId),
  );
  assert.equal(driverRidesInA.length, 2);
  assert.deepEqual(
    driverRidesInA.map((ride) => ({ id: ride.id, status: ride.rideStatus })).sort((a, b) => Number(a.id) - Number(b.id)),
    [
      { id: firstRideId, status: "cancelled" },
      { id: replacementCreate.json.id, status: "open" },
    ],
  );

  // Replacement is blocked from getting a third active ride on the same outing.
  const thirdAttempt = await call(`/api/outings/${outingAId}/carpool/rides`, {
    method: "POST",
    cookie: driverCookie,
    body: {
      departureAt: hoursFromNow(10).toISOString(),
      departureArea: "Mohandessin",
      seatCapacity: 2,
    },
  });
  assert.equal(thirdAttempt.status, 409);
  assert.equal(thirdAttempt.json?.error?.code, "RIDE_ALREADY_EXISTS");
});

test("concurrent carpool creation attempts yield at most one active carpool per user and outing", async () => {
  const payload = {
    departureAt: hoursFromNow(8.5).toISOString(),
    departureArea: "Nasr City",
    seatCapacity: 3,
  };

  const results = await Promise.all([
    call(`/api/outings/${outingAId}/carpool/rides`, {
      method: "POST",
      cookie: secondDriverCookie,
      body: payload,
    }),
    call(`/api/outings/${outingAId}/carpool/rides`, {
      method: "POST",
      cookie: secondDriverCookie,
      body: { ...payload, departureArea: "Heliopolis" },
    }),
  ]);

  const statuses = results.map((res) => res.status).sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409], JSON.stringify(results));

  const conflict = results.find((res) => res.status === 409);
  assert.equal(conflict?.json?.error?.code, "RIDE_ALREADY_EXISTS");

  const dbRides = await prisma.carpoolRide.findMany({
    where: {
      driverStudentId: secondDriver.userId,
      outingId: outingAId,
      rideStatus: { in: ["open", "closed"] },
    },
    select: { rideId: true },
  });
  assert.equal(dbRides.length, 1);
});
