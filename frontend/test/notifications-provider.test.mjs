import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as readHelpers from "../src/features/notifications/notification-read.ts";
import { createRefreshCoordinator } from "../src/shared/utils/refresh-coordinator.ts";

// Execute the real provider with controlled hooks and API responses, without a
// browser, database, or notification/email delivery.
async function loadProvider(role, { readFailure = false, reportsFailure = false, studentSourceFailure = false, batchFailure = false, lifecycleEvents = false } = {}) {
  const slots = [], effects = [], calls = [];
  let cursor = 0, output, dirty = false;
  const user = { id: "42", role, emailVerified: true, accountState: "active" };
  const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  const hooks = {
    useRef(value) { const i = cursor++; return slots[i] ??= { current: value }; },
    useState(value) {
      const i = cursor++; if (!(i in slots)) slots[i] = value;
      return [slots[i], next => { const value = typeof next === "function" ? next(slots[i]) : next; if (!Object.is(value, slots[i])) { slots[i] = value; dirty = true; } }];
    },
    useMemo(fn, deps) { const i = cursor++; if (!same(slots[i]?.deps, deps)) slots[i] = { value: fn(), deps }; return slots[i].value; },
    useCallback(fn, deps) { return hooks.useMemo(() => fn, deps); },
    useEffect(fn, deps) { const i = cursor++; if (!same(slots[i]?.deps, deps)) { const old = slots[i]; slots[i] = { deps }; effects.push(() => { old?.cleanup?.(); slots[i].cleanup = fn(); }); } },
  };
  const api = {
    get: async path => { calls.push(path); return { data: { notifications: [{ id: path.includes("memories") ? "memory_love:1" : "join_accepted:1", kind: "join_accepted", title: "Updated", detail: "", href: "/student/outings", date: null }] } }; },
  };
  const modules = {
    react: hooks,
    "react/jsx-runtime": { jsx: (_type, props) => props, jsxs: (_type, props) => props },
    "../../shared/utils/refresh-coordinator": { createRefreshCoordinator },
    "../auth/hooks/useAuth": { useAuth: () => ({ user }) },
    "../admin/api/staff-invitations.api": { listMyStaffInvitations: async () => [{ id: "3", status: "pending", invitedBy: { fullName: "Admin" }, proposedRole: "moderator", createdAt: null }] },
    "../admin/api/admin.api": { listModeratorRequests: async () => [{ userId: "7", fullName: "Applicant", email: "a@example.test", requestedAt: null }] },
    "../reports/api/reports.api": { listReports: async () => { if (reportsFailure) throw Error("Unavailable"); return { reports: [{ id: "9", targetType: "outing", severity: "low", reason: "Review", submittedAt: null }] }; } },
    "../quests/api/quests.api": { getStudentQuests: async () => ({ quests: [] }), getEarnedBadges: async () => [{ id: "2", name: "Badge", earnedAt: null }] },
    "./student-sources.api": {
      getStudentNotificationSources: async () => {
        calls.push("student-sources");
        if (batchFailure) throw Error("Offline");
        const success = value => ({ status: "fulfilled", value });
        return {
          invitations: success([{ id: "3", status: "pending", invitedBy: { fullName: "Admin" }, proposedRole: "moderator", createdAt: null }]),
          quests: success({ quests: lifecycleEvents ? [{ id: "17", name: "Attend", canComplete: true, completed: false, rewardPoints: 10 }] : [] }), badges: success([{ id: "2", name: "Badge", earnedAt: null }]),
          memories: studentSourceFailure ? { status: "rejected" } : success([]), joins: success([]), carpool: success([]),
          ...(lifecycleEvents ? { cancellations: success([{ id: "outing-cancelled:5:2026-12-21T12:00:00Z", kind: "outing_cancelled", title: "Outing cancelled", detail: "The host cancelled Museum.", href: null, date: "2026-12-21T12:00:00Z" }]) } : {}),
        };
      },
      notificationSource: async read => { const result = await read; if (result.status !== "fulfilled") throw Error("Unavailable"); return result.value; },
    },
    "./notification-context": { NotificationContext: { Provider: "Provider" } },
    "../../api/client": { __esModule: true, default: api },
    "./notification-reads.api": {
      getNotificationReads: async () => { calls.push("reads"); if (readFailure) throw Error("Offline"); return { userId: "42", read: { "invitation:3": 0 }, serverNow: Date.now() }; },
      saveNotificationReads: async () => { throw Error("Unexpected write"); },
    },
    "./notification-read": readHelpers,
  };
  const source = readFileSync(new URL("../src/features/notifications/NotificationsProvider.tsx", import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {};
  const fakeWindow = { setTimeout: () => 1, addEventListener() {}, removeEventListener() {} };
  const fakeDocument = { visibilityState: "visible", addEventListener() {}, removeEventListener() {} };
  new Function("require", "exports", "window", "document", "localStorage", "clearTimeout", code)(
    name => { assert.ok(name in modules, name); return modules[name]; }, exports,
    fakeWindow, fakeDocument, { getItem: () => null, setItem() {} }, () => {},
  );
  for (let pass = 0; pass < 12; pass++) {
    cursor = 0; dirty = false; output = exports.default({ children: null });
    for (const effect of effects.splice(0)) effect();
    await new Promise(resolve => setImmediate(resolve));
    if (!dirty) break;
  }
  for (const slot of slots) slot?.cleanup?.();
  return { state: output.value, calls };
}

test("cancellation notices remain non-navigating and quest notices target the specific quest", async () => {
  const { state } = await loadProvider("student", { lifecycleEvents: true });
  assert.equal(state.items.find(item => item.kind === "outing_cancelled")?.href, null);
  assert.equal(state.items.find(item => item.kind === "quest")?.href, "/student/quests?tab=quests&questId=17");
});

for (const role of ["student", "administrator", "moderator", "organizer"]) {
  test(`${role}: reads history is loaded independently from moderation data`, async () => {
    const { state, calls } = await loadProvider(role);
    assert.equal(calls.filter(call => call === "reads").length, 1);
    assert.equal(state.error, null);
    assert.equal(state.loading, false);
    assert.ok(!state.items.some(item => item.id === "invitation:3"), "expired invitation stays hidden");
    if (role === "student") {
      assert.ok(state.items.some(item => item.id === "badge:2"));
      assert.equal(calls.filter(call => call === "student-sources").length, 1);
      assert.equal(calls.length, 2, "one source batch plus independent read history");
      assert.equal(calls.filter(call => call.startsWith("/outings/")).length, 0);
    }
    if (role === "administrator") assert.ok(state.items.some(item => item.id === "moderator-request:7"));
    if (role === "administrator" || role === "moderator") assert.ok(state.items.some(item => item.id === "report:9"));
  });
}
test("read history failure never resurrects expired events", async () => {
  const { state } = await loadProvider("student", { readFailure: true });
  assert.deepEqual(state.items, []);
  assert.match(state.error, /couldn't be loaded/);
});

test("a failed student source preserves successful notifications and their read history", async () => {
  const { state } = await loadProvider("student", { studentSourceFailure: true });
  assert.ok(state.items.some(item => item.id === "badge:2"));
  assert.ok(!state.items.some(item => item.id === "invitation:3"));
  assert.match(state.error, /Some notifications/);
});

test("a failed student batch never resurrects dismissed notifications", async () => {
  const { state } = await loadProvider("student", { batchFailure: true });
  assert.deepEqual(state.items, []);
  assert.match(state.error, /Some notifications/);
});
test("moderation source failure preserves other notifications and read history", async () => {
  const { state } = await loadProvider("administrator", { reportsFailure: true });
  assert.ok(state.items.some(item => item.id === "moderator-request:7"));
  assert.ok(!state.items.some(item => item.id === "invitation:3"));
  assert.match(state.error, /Some notifications/);
});
