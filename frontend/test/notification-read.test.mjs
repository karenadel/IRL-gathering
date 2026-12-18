import assert from "node:assert/strict";
import test from "node:test";
import { mergeReadNotifications, notificationExpired, notificationKey, parseReadNotifications, unsyncedReads } from "../src/features/notifications/notification-read.ts";

test("read notifications survive reload and disappear five minutes after their first read", () => {
  const readAt = 1_800_000_000_000;
  const persisted = JSON.stringify({ "memory-love:4:8": readAt });
  const reloaded = parseReadNotifications(persisted);
  assert.equal(notificationExpired(undefined, readAt + 900_000), false);
  assert.equal(notificationExpired(reloaded["memory-love:4:8"], readAt + 299_999), false);
  assert.equal(notificationExpired(reloaded["memory-love:4:8"], readAt + 300_000), true);
  assert.equal(notificationExpired(parseReadNotifications(persisted)["memory-love:4:8"], readAt + 900_000), true);
});

test("legacy reads remain read and malformed browser storage is tolerated", () => {
  assert.deepEqual(parseReadNotifications('["badge:1", 42]'), { "badge:1": 0 });
  for (const raw of [null, "invalid JSON", "null", "42", '"text"']) {
    assert.deepEqual(parseReadNotifications(raw), {});
  }
  assert.deepEqual(parseReadNotifications('{"valid":100,"negative":-1,"invalid":"100"}'), { valid: 100 });
});

for (const id of ["invitation:7", "quest:2:ready", "quest:2:completed", "badge:3:2026-12-18T10:00:00Z", "memory-comment:4", "memory-love:4:8:2026-12-18T10:00:00.000Z", "join:5:8:2026-12-18T10:00:00.000Z", "join-decision:5:accepted:2026-12-18T10:00:00.000Z", "join-decision:6:rejected:2026-12-18T10:00:00.000Z"]) {
  test(`${id}: later reads and stale tabs never resurrect an expired notification`, () => {
    const first = 1_800_000_000_000;
    const earliest = mergeReadNotifications({ [id]: first }, { [id]: first + 240_000 });
    const key = notificationKey(id);
    assert.equal(earliest[key], first);
    assert.equal(notificationExpired(earliest[key], first + 300_000), true);
    const reload = mergeReadNotifications({}, parseReadNotifications(JSON.stringify(earliest)), { [id]: first + 360_000 });
    assert.equal(notificationExpired(reload[key], first + 360_001), true);
    assert.equal(notificationExpired(mergeReadNotifications(reload, {})[key], first + 900_000), true);
  });
}

test("server history restores dismissals after clearing storage or changing browser origin", () => {
  const first = 1_800_000_000_000;
  const server = { "invitation:9": first, "memory-comment:44": first };
  const freshBrowser = mergeReadNotifications({}, server);
  assert.equal(notificationExpired(freshBrowser["invitation:9"], first + 600_000), true);
  assert.equal(notificationExpired(freshBrowser["memory-comment:45"], first + 600_000), false);
});
test("badge timestamp aliases migrate while genuine new event IDs stay independent", () => {
  const migrated = parseReadNotifications('{"badge:8:old-date":100,"badge:8:new-date":200}');
  assert.deepEqual(migrated, { "badge:8": 100 });
  assert.equal(notificationKey("badge:8:another-date"), "badge:8");
  assert.notEqual(notificationKey("join:1:2:new-request"), notificationKey("join:1:2:old-request"));
  assert.notEqual(notificationKey("quest:1:ready"), notificationKey("quest:1:completed"));
});
test("only absent or earlier local reads need synchronization", () => {
  assert.deepEqual(unsyncedReads({ a: 100, b: 200, c: 300 }, { a: 100, b: 250 }), { b: 200, c: 300 });
  assert.deepEqual(unsyncedReads({ "badge:8:old-date": 100 }, { "badge:8": 100 }), {});
});
