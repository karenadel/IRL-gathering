import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

function load() {
  const calls = [];
  const pending = [];
  const source = readFileSync(new URL("../src/features/notifications/student-sources.service.ts", import.meta.url), "utf8");
  const modules = {};
  const names = [
    ["../administration/staff-invitations.service", "listMyInvitations"],
    ["../quests/quests.service", "listStudentQuests"],
    ["../quests/quests.service", "listEarnedBadges"],
    ["../memories/memories.service", "listMemoryNotifications"],
    ["../participation/participation.service", "listParticipationNotifications"],
    ["../carpool/carpool.service", "listCarpoolNotifications"],
    ["./cancellations.service", "listCancellationNotifications"],
  ];
  for (const [path, name] of names) {
    modules[path] ??= {};
    modules[path][name] = argument => {
      calls.push({ name, argument });
      return new Promise((resolve, reject) => pending.push({ resolve, reject }));
    };
  }
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  new Function("require", "exports", code)(name => { assert.ok(name in modules, name); return modules[name]; }, exports);
  return { service: exports.studentNotificationSources, calls, pending };
}

test("seven student sources start concurrently and retain stable event identifiers", async () => {
  const { service, calls, pending } = load();
  const auth = { user: { userId: 42, role: "student" } };
  const work = service(auth);
  assert.equal(calls.length, 7);
  for (const { name, argument } of calls) assert.equal(argument, name === "listCarpoolNotifications" ? 42 : auth);
  const event = { id: "join-decision:9:accepted:2026-12-18T10:00:00.000Z", date: "2026-12-18T10:00:00.000Z" };
  pending.forEach((p, index) => p.resolve(index === 4 ? [event] : []));
  const result = await work;
  assert.deepEqual(result.joins, { status: "fulfilled", value: [event] });
  assert.equal(Object.keys(result).length, 7);
});

test("one source failure does not expose its error or discard successful sources", async () => {
  const { service, pending } = load();
  const work = service({ user: { userId: 42, role: "student" } });
  pending.forEach((p, i) => i === 3 ? p.reject(Error("PRIVATE QUERY DETAILS")) : p.resolve([{ id: i }]));
  const result = await work;
  assert.deepEqual(result.memories, { status: "rejected" });
  assert.equal(result.badges.status, "fulfilled");
  assert.ok(!JSON.stringify(result).includes("PRIVATE QUERY DETAILS"));
});
