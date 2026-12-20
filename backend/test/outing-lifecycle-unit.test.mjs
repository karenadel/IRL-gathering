import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

function load(path, modules) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  new Function("require", "exports", code)(name => { assert.ok(name in modules, name); return modules[name]; }, exports);
  return exports;
}
const auth = { user: { userId: 42 } };

test("open joined/requested and saved lists have no start/end cutoff; history stays completed and accepted", async () => {
  const queries = [];
  const model = { count: async () => 0, findMany: async query => { queries.push(query); return []; } };
  const service = load("../src/features/saved-outings/saved-outings.service.ts", {
    "../../config/prisma": { prisma: { participation: model, savedOuting: model, outing: model, $transaction: values => Promise.all(values) } },
    "../../shared/course-procedure-errors": {}, "../../shared/errors": {},
    "../outings/outings.service": { visibleOutingWhere: () => ({ removedAt: null }) },
  });
  for (const status of ["all", "accepted", "pending"]) {
    await service.getParticipatingOutings(auth, { status, page: 1 });
    const { where } = queries.pop();
    assert.equal(where.outing.status, "open");
    assert.ok(!("startAt" in where.outing) && !("endAt" in where.outing));
    assert.equal(where.studentId, 42);
    assert.deepEqual(where.joinStatus, status === "all" ? { in: ["pending", "accepted"] } : status);
  }
  await service.getSavedOutings(auth, { scope: "upcoming", page: 1 });
  assert.deepEqual(queries.pop().where.outing, { status: "open" });
  await service.getSavedOutings(auth, { scope: "past", page: 1 });
  assert.deepEqual(queries.pop().where.outing, { status: { in: ["completed", "cancelled"] } });
  await service.getSavedOutings(auth, { scope: "reminders", page: 1 });
  assert.ok(queries.pop().where.outing.startAt.gt instanceof Date);
  await service.getOutingHistory(auth, { page: 1 });
  const { where } = queries.pop();
  assert.equal(where.status, "completed");
  assert.deepEqual(where.OR, [{ hostStudentId: 42 }, { participations: { some: { studentId: 42, joinStatus: "accepted" } } }]);
});

test("ride cancellation marks accepted seats only and revokes both contact consents", async () => {
  const queries = [];
  const { cancelRideRequestWrites } = load("../src/features/carpool/cancellation-writes.ts", {});
  const date = new Date("2026-12-21T12:00:00Z");
  await Promise.all(cancelRideRequestWrites({ carpoolRequest: { updateMany: async query => queries.push(query) } }, { rideId: 7 }, date));
  assert.equal(queries.length, 2);
  assert.deepEqual(queries[0].where.AND, [{ rideId: 7 }, { requestStatus: "accepted" }]);
  assert.equal(queries[0].data.rideCancelledAt, date);
  assert.deepEqual(queries[1].where.AND, [{ rideId: 7 }, { requestStatus: "pending" }]);
  assert.ok(!("rideCancelledAt" in queries[1].data));
  for (const query of queries) {
    assert.equal(query.data.requestStatus, "cancelled");
    assert.equal(query.data.passengerContactConsent, false);
    assert.equal(query.data.driverContactConsent, false);
  }
});

test("My Carpools keeps ongoing rides and accepted seats cancelled by the driver, excluding self-withdrawals", async () => {
  let query;
  const { getMyCarpools } = load("../src/features/carpool/carpool.service.ts", {
    "../../config/prisma": { prisma: {
      outing: { findMany: async () => [] },
      carpoolRide: { count: async () => 0, findMany: async args => { query = args; return []; } },
    } },
    "../../shared/errors": {}, "./cancellation-writes": {},
    "../outings/outings.service": { visibleOutingWhere: () => ({ removedAt: null }) },
  });
  await getMyCarpools(auth, { tab: "joined", page: 1 });
  const request = query.where.AND[0].AND[0].requests.some;
  assert.equal(request.studentId, 42);
  assert.deepEqual(request.OR, [
    { requestStatus: { in: ["pending", "accepted"] } },
    { requestStatus: "cancelled", rideCancelledAt: { not: null } },
  ]);
  const serialized = JSON.stringify(query.where);
  assert.ok(!serialized.includes("startAt") && !serialized.includes("endAt") && !serialized.includes("departureAt"));
});

test("cancellation notices use stable IDs, accepted recipients and no navigation", async () => {
  const queries = [];
  const date = new Date("2026-12-21T12:00:00Z");
  const { listCancellationNotifications } = load("../src/features/notifications/cancellations.service.ts", {
    "../../config/prisma": { prisma: {
      participation: { findMany: async query => { queries.push(query); return [{ outing: { outingId: 3, title: "Museum", cancelledAt: date } }]; } },
      carpoolRequest: { findMany: async query => { queries.push(query); return [{ rideId: 7, rideCancelledAt: date, ride: { outing: { title: "Walk" } } }]; } },
    } },
    "../outings/outings.service": { visibleOutingWhere: () => ({ removedAt: null }) },
  });
  const first = await listCancellationNotifications(auth);
  assert.deepEqual(await listCancellationNotifications(auth), first);
  assert.equal(first.length, 2);
  assert.ok(first.every(item => item.href === null && item.date === date.toISOString()));
  assert.deepEqual(first.map(item => item.kind), ["outing_cancelled", "carpool_cancelled"]);
  assert.equal(queries[0].where.studentId, 42);
  assert.equal(queries[0].where.joinStatus, "accepted");
  assert.deepEqual(queries[0].where.outing.cancelledAt, { not: null });
  assert.equal(queries[1].where.studentId, 42);
  assert.deepEqual(queries[1].where.rideCancelledAt, { not: null });
  assert.deepEqual(queries[1].where.ride.outing.status, { not: "cancelled" }, "whole-outing cancellation does not duplicate a ride notice");
});
