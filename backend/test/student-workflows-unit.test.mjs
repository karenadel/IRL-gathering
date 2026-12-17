import assert from "node:assert/strict";
import test from "node:test";
import * as carpool from "../dist/src/features/carpool/carpool.validation.js";
import * as saved from "../dist/src/features/saved-outings/saved-outings.validation.js";
import * as participation from "../dist/src/features/participation/participation.validation.js";

const invalid = fn => assert.throws(fn, error => error.status === 400 || error.statusCode === 400);
const validRide = { departureAt: "2027-01-01T12:00:00Z", departureArea: " Dokki ", seatCapacity: 2 };
test("Carpool parsing trims area and returns a Date without changing seat capacity", () => {
  const result = carpool.createRideInputFrom(validRide);
  assert.equal(result.departureArea, "Dokki");
  assert.equal(result.departureAt.toISOString(), validRide.departureAt.replace("Z", ".000Z"));
  assert.equal(result.seatCapacity, 2);
});
for (const value of [0, -1, 1.5, true, "abc", null, undefined, {}, []]) {
  test(`Carpool IDs reject ${JSON.stringify(value)}`, () => {
    for (const parse of [carpool.outingIdFrom, carpool.rideIdFrom, carpool.studentIdFrom]) invalid(() => parse(value));
  });
}
for (const [field, value] of [
  ["departureAt", "not-a-date"], ["departureAt", null], ["departureAt", 0],
  ["departureArea", " "], ["departureArea", "a".repeat(151)], ["departureArea", null],
  ["seatCapacity", 0], ["seatCapacity", -1], ["seatCapacity", true], ["seatCapacity", 1.5],
]) {
  test(`Carpool invalid ${field}: ${JSON.stringify(value)}`, () => invalid(() => carpool.createRideInputFrom({ ...validRide, [field]: value })));
}
test("Carpool valid tabs, request/ride states and default pagination", () => {
  assert.deepEqual(carpool.myCarpoolsQueryFrom({}), { tab: "all", outingId: undefined, page: 1 });
  for (const tab of ["all", "offered", "joined"]) assert.equal(carpool.myCarpoolsQueryFrom({ tab }).tab, tab);
  for (const status of ["all", "open", "closed", "cancelled"]) assert.equal(carpool.rideListQueryFrom({ status }).status, status);
  for (const status of ["all", "pending", "accepted", "rejected", "cancelled"]) assert.equal(carpool.requestListQueryFrom({ status }).status, status);
  invalid(() => carpool.myCarpoolsQueryFrom({ tab: "accepted" }));
  invalid(() => carpool.rideListQueryFrom({ status: "pending" }));
  invalid(() => carpool.requestListQueryFrom({ status: "open" }));
});
test("Consent and reminder flags require actual booleans", () => {
  for (const value of ["true", "false", 0, 1, null, undefined, {}, []]) {
    invalid(() => carpool.consentFrom(value));
    invalid(() => participation.consentFrom(value));
    invalid(() => saved.reminderInputFrom({ enabled: value }));
  }
  for (const value of [true, false]) {
    assert.equal(carpool.consentFrom(value), value);
    assert.equal(participation.consentFrom(value), value);
    assert.deepEqual(saved.reminderInputFrom({ enabled: value }), { enabled: value });
  }
});
test("Saved and participating tabs accept only their supported values", () => {
  for (const status of ["all", "pending", "accepted"]) assert.equal(saved.participatingQueryFrom({ status }).status, status);
  for (const scope of ["upcoming", "past", "reminders"]) assert.equal(saved.savedQueryFrom({ scope }).scope, scope);
  invalid(() => saved.participatingQueryFrom({ status: "rejected" }));
  invalid(() => saved.savedQueryFrom({ scope: "all" }));
  for (const parse of [saved.participatingQueryFrom, saved.savedQueryFrom, saved.historyQueryFrom, carpool.myCarpoolsQueryFrom]) {
    for (const page of ["0", "-1", "1.5", "abc"]) invalid(() => parse({ page }));
  }
});
test("Attendance accepts attended/no_show and rejects join statuses", () => {
  for (const status of ["attended", "no_show"]) assert.equal(participation.attendanceStatusFrom(status), status);
  for (const status of ["accepted", "pending", "not_recorded", null, true]) invalid(() => participation.attendanceStatusFrom(status));
});
