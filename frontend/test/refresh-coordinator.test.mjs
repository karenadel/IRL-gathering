import assert from "node:assert/strict";
import test from "node:test";
import { createRefreshCoordinator as createQueue } from "../src/shared/utils/refresh-coordinator.ts";
const createRefreshCoordinator = (load, interval, now) => {
  const queue = createQueue(interval, now);
  return { ...queue, request: (force = false) => queue.request(load, force) };
};
const deferred = () => { let resolve; const promise = new Promise(yes => { resolve = yes; }); return { promise, resolve }; };
test("focus, bell and poll events share a request and respect the refresh cadence", async () => {
  let time = 0, calls = 0; const wait = deferred();
  const queue = createRefreshCoordinator(async () => { calls++; await wait.promise; }, 60_000, () => time);
  const one = queue.request(), two = queue.request();
  assert.equal(one, two); await Promise.resolve(); assert.equal(calls, 1);
  wait.resolve(); await one;
  time = 59_999; await queue.request(); assert.equal(calls, 1); assert.equal(queue.delay(), 1);
  time = 60_000; await queue.request(); assert.equal(calls, 2);
});
test("mutations during an active request queue exactly one fresh follow-up", async () => {
  let calls = 0; const wait = deferred();
  const queue = createRefreshCoordinator(async () => { calls++; if (calls === 1) await wait.promise; });
  const first = queue.request(); await Promise.resolve();
  queue.request(true); queue.request(true); queue.request();
  assert.equal(calls, 1); wait.resolve(); await first; assert.equal(calls, 2);
});
test("reset cancels queued work before it starts (StrictMode/account changes)", async () => {
  let calls = 0; const queue = createRefreshCoordinator(() => { calls++; });
  const discarded = queue.request(); queue.reset();
  const active = queue.request(); await Promise.all([discarded, active]); assert.equal(calls, 1);
});
test("a stale request cannot clear a newer request or run a queued old-account refresh", async () => {
  let calls = 0; const old = deferred(), current = deferred();
  const queue = createRefreshCoordinator(async () => { calls++; await (calls === 1 ? old.promise : current.promise); });
  const first = queue.request(); await Promise.resolve(); queue.request(true);
  queue.reset(); const second = queue.request(); await Promise.resolve();
  old.resolve(); await first;
  assert.equal(queue.request(), second); assert.equal(calls, 2);
  current.resolve(); await second; assert.equal(calls, 2);
});
test("failed reads release the in-flight lock and explicit retry can bypass cooldown", async () => {
  let calls = 0;
  const queue = createRefreshCoordinator(() => { if (++calls === 1) throw new Error("offline"); });
  await assert.rejects(queue.request(), /offline/);
  await queue.request(); assert.equal(calls, 1);
  await queue.request(true); assert.equal(calls, 2);
});
