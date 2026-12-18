import assert from "node:assert/strict";
import test from "node:test";
import { notificationReadsFrom } from "../dist/src/features/notifications/notification-reads.validation.js";
const body = notifications => ({ userId: "1", notifications });
test("notification reads normalize badge aliases, deduplicate by earliest read and clamp future clocks", () => {
  const parsed = notificationReadsFrom(body([
    { id: "badge:9:old", readAt: 100 }, { id: "badge:9:new", readAt: 200 },
    { id: "comment:2", readAt: 999999 }, { id: "comment:3" },
  ]), 1, 1000);
  assert.deepEqual(parsed.map(r => [r.id, r.readAt.getTime()]), [["badge:9", 100], ["comment:2", 1000], ["comment:3", 1000]]);
});
test("notification input rejects malformed data and changed account ownership", () => {
  const invalid = [null, [], {}, body([]), body(Array.from({ length: 201 }, (_, i) => ({ id: String(i) }))),
    ...[null, {}, { id: "" }, { id: "a".repeat(256) }, { id: " a " }, { id: "a", readAt: -1 }, { id: "a", readAt: "100" }, { id: "a", readAt: Infinity }, { id: "a", unknown: true }].map(value => body([value]))];
  for (const input of invalid) assert.throws(() => notificationReadsFrom(input, 1), e => e.status === 400);
  assert.throws(() => notificationReadsFrom({ userId: "2", notifications: [{ id: "a" }] }, 1), e => e.status === 409);
});
