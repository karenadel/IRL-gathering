import assert from "node:assert/strict";
import test, { before, after } from "node:test";
import bcrypt from "bcryptjs";
import "dotenv/config";

function identity(raw) {
  const u = new URL(raw);
  return `${u.hostname.toLowerCase().replace(/-pooler(?=\.)/, "")}:${u.port || "5432"}${u.pathname}:${u.searchParams.get("schema") ?? "public"}`;
}
if (!process.env.TEST_DATABASE_URL || !process.env.DATABASE_URL ||
    process.env.TEST_DATABASE_ISOLATED !== "yes" || process.env.IRL_TEST_DISPOSABLE !== "yes" ||
    identity(process.env.TEST_DATABASE_URL) === identity(process.env.DATABASE_URL)) {
  throw new Error("Use a distinct disposable TEST_DATABASE_URL, TEST_DATABASE_ISOLATED=yes and IRL_TEST_DISPOSABLE=yes");
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_MAIL_TRANSPORT = "memory";
const { app } = await import("../dist/src/app.js");
const { prisma } = await import("../dist/src/config/prisma.js");
const run = `${Date.now().toString(36)}-${process.pid}`;
const password = "CorrectHorse!2345";
const users = {}, cookies = {}, userIds = [], outingIds = [];
let server, base, interestId, venueId;
const later = hours => new Date(Date.now() + hours * 3_600_000);

async function call(who, path, method = "GET", body) {
  const headers = { Origin: base };
  if (cookies[who]) headers.Cookie = cookies[who];
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${base}${path}`, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const text = await response.text();
  return { status: response.status, json: text ? JSON.parse(text) : null,
    cookie: response.headers.get("set-cookie")?.split(";")[0] };
}
async function expect(who, path, method, status, body) {
  const result = await call(who, path, method, body);
  assert.equal(result.status, status, `${method} ${path}: ${JSON.stringify(result.json)}`);
  return result.json;
}
const part = o => `/api/outings/${o.outingId}/participation`;
const rides = o => `/api/outings/${o.outingId}/carpool/rides`;
async function outing(overrides = {}) {
  const o = await prisma.outing.create({ data: {
    hostStudentId: users.host.userId, interestId, venueId,
    title: `Workflow ${run} ${outingIds.length}`, description: "Private automated test fixture",
    startAt: later(24), endAt: later(28), capacity: 10, audienceGender: "all",
    budgetPerPerson: 20, status: "open", ...overrides,
  } });
  outingIds.push(o.outingId);
  return o;
}
async function members(o, names = ["driverA", "driverB", "passengerA", "passengerB"]) {
  await prisma.participation.createMany({ data: names.map(name => ({
    studentId: users[name].userId, outingId: o.outingId, joinStatus: "accepted",
  })) });
}
async function offer(o, driver = "driverA", overrides = {}) {
  return expect(driver, rides(o), "POST", 201, {
    departureAt: later(23).toISOString(), departureArea: "Dokki", seatCapacity: 2, ...overrides,
  });
}
async function request(o, ride, who = "passengerA") {
  return expect(who, `${rides(o)}/${ride.id}/requests`, "POST", 201);
}
async function accept(o, ride, passenger = "passengerA", driver = "driverA") {
  return expect(driver, `${rides(o)}/${ride.id}/requests/${users[passenger].userId}/accept`, "PATCH", 200);
}

before(async () => {
  server = app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  const hash = await bcrypt.hash(password, 4);
  for (const [i, name] of ["host", "driverA", "driverB", "passengerA", "passengerB", "outsider"].entries()) {
    const user = await prisma.user.create({ data: {
      fullName: `Workflow ${name} ${run}`, email: `workflow.${name}.${run}@eng-st.cu.edu.eg`,
      passwordHash: hash, contact: `+20100000010${i}`, gender: "female", role: "student",
      emailVerifiedAt: new Date(), student: { create: { academicYear: 2, onboardingCompletedAt: new Date() } },
    } });
    users[name] = user; userIds.push(user.userId);
    const login = await call(null, "/api/auth/login", "POST", { email: user.email, password });
    assert.equal(login.status, 200, JSON.stringify(login.json));
    assert.ok(login.cookie); cookies[name] = login.cookie;
  }
  interestId = (await prisma.interest.create({ data: {
    interestName: `Workflow ${run}`, interestCategory: "Testing", isCustom: true,
    createdByStudentId: users.host.userId,
  } })).interestId;
  venueId = (await prisma.venue.create({ data: {
    venueName: `Workflow ${run}`, generalArea: "Dokki", address: "Private test address",
    createdByStudentId: users.host.userId, createdAt: new Date(),
  } })).venueId;
});
after(async () => {
  try {
    if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
    // Delete only this run's fixtures, including partially completed setup.
    await prisma.$transaction(async tx => {
      await tx.carpoolRequest.deleteMany({ where: { ride: { outingId: { in: outingIds } } } });
      await tx.carpoolRide.deleteMany({ where: { outingId: { in: outingIds } } });
      await tx.savedOuting.deleteMany({ where: { outingId: { in: outingIds } } });
      await tx.participation.deleteMany({ where: { outingId: { in: outingIds } } });
      await tx.outing.deleteMany({ where: { outingId: { in: outingIds } } });
      if (venueId) await tx.venue.delete({ where: { venueId } });
      if (interestId) await tx.interest.delete({ where: { interestId } });
      await tx.session.deleteMany({ where: { userId: { in: userIds } } });
      await tx.student.deleteMany({ where: { userId: { in: userIds } } });
      await tx.user.deleteMany({ where: { userId: { in: userIds } } });
    });
  } finally { await prisma.$disconnect(); }
});

test("Participation: own-host prohibition, duplicate requests, host-only management and reject/reapply", async () => {
  const o = await outing();
  await expect("host", part(o), "POST", 409);
  await expect("passengerA", part(o), "POST", 201);
  await expect("passengerA", part(o), "POST", 409);
  await expect("outsider", `${part(o)}/requests`, "GET", 403);
  await expect("outsider", `${part(o)}/${users.passengerA.userId}/approve`, "PATCH", 403);
  await expect("passengerA", `${part(o)}/contact-consent`, "PATCH", 409, { consent: true });
  await expect("host", `${part(o)}/${users.passengerA.userId}/reject`, "PATCH", 200);
  await expect("passengerA", part(o), "POST", 201);
  const state = await expect("passengerA", part(o), "GET", 200);
  assert.equal(state.joinStatus, "pending");
  assert.equal(state.studentContactConsent, false);
  assert.equal(state.hostContactConsent, false);
});

test("Participation: concurrent approval cannot overbook the final seat; host is extra", async () => {
  const o = await outing({ capacity: 1 });
  for (const name of ["passengerA", "passengerB"]) await expect(name, part(o), "POST", 201);
  const results = await Promise.all(["passengerA", "passengerB"].map(name =>
    call("host", `${part(o)}/${users[name].userId}/approve`, "PATCH")));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409], JSON.stringify(results));
  assert.equal(await prisma.participation.count({ where: { outingId: o.outingId, joinStatus: "accepted" } }), 1);
});

test("Participation: contacts require mutual consent, survive reload and disappear after revocation", async () => {
  const o = await outing(); await members(o, ["passengerA"]);
  const own = `${part(o)}/contact-consent`, host = `${part(o)}/${users.passengerA.userId}/contact-consent`;
  assert.equal((await expect("passengerA", part(o), "GET", 200)).hostContact, null);
  assert.equal((await expect("passengerA", own, "PATCH", 200, { consent: true })).hostContact, null);
  assert.equal((await expect("host", host, "PATCH", 200, { consent: true })).studentContact, users.passengerA.contact);
  assert.equal((await expect("passengerA", part(o), "GET", 200)).hostContact, users.host.contact);
  await expect("outsider", host, "PATCH", 403, { consent: true });
  await expect("passengerA", own, "PATCH", 400, { consent: "true" });
  await expect("host", host, "PATCH", 200, { consent: false });
  assert.equal((await expect("passengerA", part(o), "GET", 200)).hostContact, null);
});

test("Attendance: only host, only accepted students, only after end; correction works", async () => {
  const o = await outing(); await members(o, ["passengerA"]);
  const path = `${part(o)}/${users.passengerA.userId}/attendance`;
  await expect("host", path, "PATCH", 409, { status: "attended" });
  await prisma.outing.update({ where: { outingId: o.outingId }, data: { startAt: later(-3), endAt: later(-1) } });
  await expect("outsider", path, "PATCH", 403, { status: "attended" });
  for (const status of ["attended", "no_show", "attended"]) {
    assert.equal((await expect("host", path, "PATCH", 200, { status })).attendanceStatus, status);
  }
  await expect("host", path, "PATCH", 400, { status: "pending" });
  await prisma.participation.create({ data: { studentId: users.passengerB.userId, outingId: o.outingId } });
  await expect("host", `${part(o)}/${users.passengerB.userId}/attendance`, "PATCH", 409, { status: "attended" });
});

test("Saved outings: idempotence, persistent reminder, account isolation and idempotent unsave", async () => {
  const o = await outing(), path = `/api/outings/${o.outingId}/save`;
  await expect("passengerA", `${path}/reminder`, "PATCH", 404, { enabled: true });
  for (let i = 0; i < 2; i++) await expect("passengerA", path, "PUT", 200);
  assert.equal(await prisma.savedOuting.count({ where: { outingId: o.outingId } }), 1);
  await expect("passengerA", `${path}/reminder`, "PATCH", 400, { enabled: "true" });
  await expect("passengerA", `${path}/reminder`, "PATCH", 200, { enabled: true });
  const own = await expect("passengerA", `/api/outings/${o.outingId}`, "GET", 200);
  assert.equal(own.isSaved, true); assert.equal(own.reminderEnabled, true);
  const other = await expect("passengerB", `/api/outings/${o.outingId}`, "GET", 200);
  assert.equal(other.isSaved, false); assert.equal(other.reminderEnabled, false);
  await expect("passengerA", `${path}/reminder`, "PATCH", 200, { enabled: false });
  for (let i = 0; i < 2; i++) await expect("passengerA", path, "DELETE", 204);
  assert.equal(await prisma.savedOuting.count({ where: { outingId: o.outingId } }), 0);
});

test("Reminders: cannot enable after start or cancellation", async () => {
  for (const data of [{ startAt: later(-1) }, { status: "cancelled" }]) {
    const o = await outing(); const path = `/api/outings/${o.outingId}/save`;
    await expect("passengerA", path, "PUT", 200);
    await prisma.outing.update({ where: { outingId: o.outingId }, data });
    await expect("passengerA", `${path}/reminder`, "PATCH", 409, { enabled: true });
  }
});

test("Participating tabs and history keep pending, accepted and completed outings separate", async () => {
  const pending = await outing(), accepted = await outing(), rejected = await outing();
  for (const [o, joinStatus] of [[pending, "pending"], [accepted, "accepted"], [rejected, "rejected"]]) {
    await prisma.participation.create({ data: { outingId: o.outingId, studentId: users.passengerA.userId, joinStatus } });
  }
  for (const status of ["all", "pending", "accepted"]) {
    const data = await expect("passengerA", `/api/outings/participating?status=${status}`, "GET", 200);
    const ids = data.outings.map(o => o.id);
    assert.equal(ids.includes(String(pending.outingId)), status !== "accepted");
    assert.equal(ids.includes(String(accepted.outingId)), status !== "pending");
    assert.equal(ids.includes(String(rejected.outingId)), false);
  }
  await prisma.outing.update({ where: { outingId: accepted.outingId }, data: { startAt: later(-3), endAt: later(-1), status: "completed" } });
  const history = await expect("passengerA", "/api/outings/history", "GET", 200);
  const entry = history.outings.find(o => o.id === String(accepted.outingId));
  assert.ok(entry); assert.equal(entry.myRole, "participant");
  assert.equal(history.outings.some(o => o.id === String(pending.outingId)), false);
  const hosted = await expect("host", "/api/outings/history", "GET", 200);
  assert.equal(hosted.outings.find(o => o.id === String(accepted.outingId)).myRole, "host");
  await expect("passengerA", "/api/outings/participating?status=rejected", "GET", 400);
});

test("Completing an ended outing rejects pending requests and prevents premature completion", async () => {
  const o = await outing(); await members(o, ["passengerA"]);
  await expect("passengerB", part(o), "POST", 201);
  const path = `/api/outings/${o.outingId}/complete`;
  await expect("host", path, "PATCH", 409);
  await prisma.outing.update({ where: { outingId: o.outingId }, data: { startAt: later(-3), endAt: later(-1) } });
  await expect("outsider", path, "PATCH", 403);
  await expect("host", path, "PATCH", 200);
  const rows = await prisma.participation.findMany({ where: { outingId: o.outingId } });
  assert.equal(rows.find(r => r.studentId === users.passengerA.userId).joinStatus, "accepted");
  assert.equal(rows.find(r => r.studentId === users.passengerB.userId).joinStatus, "rejected");
});

test("Carpool: membership, host as driver, unique offer and departure two-hour boundary", async () => {
  const o = await outing(); await members(o);
  await expect("outsider", rides(o), "GET", 403);
  await expect("outsider", rides(o), "POST", 403, { departureAt: later(23), departureArea: "Giza", seatCapacity: 1 });
  await expect("host", rides(o), "POST", 409, { departureAt: later(-1), departureArea: "Giza", seatCapacity: 1 });
  await expect("host", rides(o), "POST", 409, { departureAt: new Date(o.endAt.getTime() - 7_200_000 + 1000), departureArea: "Giza", seatCapacity: 1 });
  await offer(o, "host", { departureAt: new Date(o.endAt.getTime() - 7_200_000).toISOString() });
  await expect("host", rides(o), "POST", 409, { departureAt: later(23), departureArea: "Giza", seatCapacity: 1 });
  await expect("driverA", rides(o), "POST", 400, { departureAt: later(23), departureArea: "Giza", seatCapacity: 0 });
});

test("Carpool: first acceptance cancels other pending requests and prevents another accepted ride", async () => {
  const o = await outing(); await members(o);
  const a = await offer(o), b = await offer(o, "driverB");
  await request(o, a); await request(o, b);
  await expect("passengerA", `${rides(o)}/${a.id}/requests`, "POST", 409);
  await expect("driverA", `${rides(o)}/${a.id}/requests`, "POST", 409);
  await accept(o, a);
  const cancelled = await prisma.carpoolRequest.findUnique({ where: { studentId_rideId: { studentId: users.passengerA.userId, rideId: Number(b.id) } } });
  assert.equal(cancelled.requestStatus, "cancelled");
  await expect("passengerA", `${rides(o)}/${b.id}/requests`, "POST", 409);
  const mine = await expect("passengerA", `/api/carpools/mine?tab=joined&outingId=${o.outingId}`, "GET", 200);
  assert.equal(mine.rides.length, 1); assert.equal(mine.rides[0].id, a.id);
});

test("Carpool: parallel acceptance cannot overbook one passenger seat", async () => {
  const o = await outing(); await members(o); const a = await offer(o, "driverA", { seatCapacity: 1 });
  await request(o, a); await request(o, a, "passengerB");
  const results = await Promise.all(["passengerA", "passengerB"].map(name => call("driverA", `${rides(o)}/${a.id}/requests/${users[name].userId}/accept`, "PATCH")));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409], JSON.stringify(results));
  const list = await expect("passengerA", rides(o), "GET", 200);
  assert.equal(list.rides[0].acceptedPassengers, 1); assert.equal(list.rides[0].availableSeats, 0);
  await expect("driverA", `${rides(o)}/${a.id}`, "PATCH", 400, { seatCapacity: 0.5 });
});

test("Carpool: simultaneous offers cannot both accept the same passenger", async () => {
  const o = await outing(); await members(o);
  const a = await offer(o), b = await offer(o, "driverB");
  await request(o, a); await request(o, b);
  const results = await Promise.all([[a, "driverA"], [b, "driverB"]].map(([r, driver]) =>
    call(driver, `${rides(o)}/${r.id}/requests/${users.passengerA.userId}/accept`, "PATCH")));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409], JSON.stringify(results));
  assert.equal(await prisma.carpoolRequest.count({ where: { studentId: users.passengerA.userId, ride: { outingId: o.outingId }, requestStatus: "accepted" } }), 1);
});

test("Carpool: capacity cannot shrink below accepted passengers; leaving clears membership and contacts", async () => {
  const o = await outing(); await members(o); const a = await offer(o);
  await request(o, a); await request(o, a, "passengerB");
  await accept(o, a); await accept(o, a, "passengerB");
  await expect("driverA", `${rides(o)}/${a.id}`, "PATCH", 409, { seatCapacity: 1 });
  await expect("passengerA", `${part(o)}`, "DELETE", 204);
  const state = await prisma.carpoolRequest.findUnique({ where: { studentId_rideId: { studentId: users.passengerA.userId, rideId: Number(a.id) } } });
  assert.equal(state.requestStatus, "cancelled");
  assert.equal(state.passengerContactConsent, false); assert.equal(state.driverContactConsent, false);
  await expect("passengerA", rides(o), "GET", 403);
});

test("Carpool: pairwise consent, persistent state, nonowner denial, close and cancel", async () => {
  const o = await outing(); await members(o); const a = await offer(o);
  await request(o, a); await request(o, a, "passengerB"); await accept(o, a);
  const path = `${rides(o)}/${a.id}`;
  await expect("driverB", `${path}/requests`, "GET", 403);
  await expect("driverB", path, "PATCH", 403, { departureArea: "Other" });
  const passenger = `${path}/requests/me/contact-consent`;
  const driver = `${path}/requests/${users.passengerA.userId}/contact-consent`;
  assert.equal((await expect("passengerA", passenger, "PATCH", 200, { consent: true })).driverContact, null);
  await expect("driverA", driver, "PATCH", 200, { consent: true });
  assert.equal((await expect("passengerA", rides(o), "GET", 200)).rides[0].driverContact, users.driverA.contact);
  assert.equal((await expect("passengerB", rides(o), "GET", 200)).rides[0].driverContact, null);
  await expect("passengerA", passenger, "PATCH", 200, { consent: false });
  assert.equal((await expect("passengerA", rides(o), "GET", 200)).rides[0].driverContact, null);
  await expect("driverA", `${path}/close`, "PATCH", 200);
  const list = await expect("driverA", `${path}/requests`, "GET", 200);
  assert.equal(list.requests.find(r => r.studentId === String(users.passengerA.userId)).requestStatus, "accepted");
  assert.equal(list.requests.find(r => r.studentId === String(users.passengerB.userId)).requestStatus, "rejected");
  await expect("passengerB", `${path}/requests`, "POST", 409);
  await expect("driverA", `${path}/cancel`, "PATCH", 200);
  await expect("driverA", `${path}/cancel`, "PATCH", 200);
  assert.equal((await prisma.carpoolRequest.findUnique({ where: { studentId_rideId: { studentId: users.passengerA.userId, rideId: Number(a.id) } } })).requestStatus, "cancelled");
});

test("Carpool: all/offered/joined, pagination, foreign outing and malformed inputs", async () => {
  const o = await outing(), other = await outing(); await members(o); await members(other);
  const ride = await offer(o);
  const all = await expect("driverA", "/api/carpools/mine", "GET", 200);
  assert.ok(all.rides.some(r => r.id === ride.id));
  const offered = await expect("driverA", `/api/carpools/mine?tab=offered&outingId=${o.outingId}`, "GET", 200);
  assert.deepEqual(offered.rides.map(r => r.id), [ride.id]);
  const empty = await expect("driverA", `/api/carpools/mine?tab=offered&outingId=${other.outingId}`, "GET", 200);
  assert.equal(empty.rides.length, 0);
  await expect("driverA", `${rides(other)}/${ride.id}/requests`, "GET", 404);
  for (const query of ["tab=invalid", "page=0", "page=1.5", "outingId=abc"]) await expect("driverA", `/api/carpools/mine?${query}`, "GET", 400);
  assert.deepEqual((await expect("driverA", `${rides(o)}?page=99999`, "GET", 200)).rides, []);
  await expect(null, rides(o), "GET", 401);
});
