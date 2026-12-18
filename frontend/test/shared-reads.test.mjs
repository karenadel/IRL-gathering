import assert from "node:assert/strict";
import test from "node:test";
import { createSharedReads } from "../src/api/shared-reads.ts";

const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};
test("Concurrent consumers share one request and reuse its result for fifteen seconds", async () => {
  let now = 0, requests = 0;
  const cache = createSharedReads(() => now);
  const load = async () => ({ sequence: ++requests });
  const first = cache.read("quests", load), second = cache.read("quests", load);
  assert.equal(first, second);
  assert.deepEqual(await first, { sequence: 1 });
  now = 14_999;
  assert.deepEqual(await cache.read("quests", load), { sequence: 1 });
  now = 15_000;
  assert.deepEqual(await cache.read("quests", load), { sequence: 2 });
  assert.equal(requests, 2);
});
test("Mutation/account invalidation cannot let an older pending request repopulate the cache", async () => {
  const cache = createSharedReads();
  const old = deferred();
  const first = cache.read("quests", () => old.promise);
  cache.clear();
  const fresh = await cache.read("quests", async () => "new account or updated data");
  old.resolve("old"); await first;
  assert.equal(await cache.read("quests", async () => "unexpected reload"), fresh);
});
test("Failed reads are not cached and a failing old request cannot evict the new one", async () => {
  const cache = createSharedReads();
  await assert.rejects(cache.read("quests", async () => { throw new Error("offline"); }), /offline/);
  assert.equal(await cache.read("quests", async () => "retry"), "retry");
  const old = deferred();
  const pending = cache.read("badges", () => old.promise);
  cache.clear();
  await cache.read("badges", async () => "fresh");
  old.reject(new Error("old request failed"));
  await assert.rejects(pending, /old request failed/);
  assert.equal(await cache.read("badges", async () => "wrong"), "fresh");
});
test("Zero lifetime coalesces pending auth checks without caching a completed session", async () => {
  const cache = createSharedReads(() => 0);
  let loads = 0;
  const load = async () => ++loads;
  const one = cache.read("auth", load, 0), two = cache.read("auth", load, 0);
  assert.equal(one, two); assert.equal(await one, 1);
  assert.equal(await cache.read("auth", load, 0), 2);
});
