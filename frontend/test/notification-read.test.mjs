import assert from "node:assert/strict";
import test from "node:test";
import { notificationExpired, parseReadNotifications } from "../src/features/notifications/notification-read.ts";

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
