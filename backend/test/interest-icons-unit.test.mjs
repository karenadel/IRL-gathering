import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { INTEREST_ICONS } from "../dist/src/features/catalog/interest-icons.js";

function routes(sourcePath, prisma) {
  const handlers = {};
  const router = Object.fromEntries(["post", "get", "patch", "delete"].map(method => [method, (path, ...steps) => { handlers[`${method} ${path}`] = steps.at(-1); }]));
  class AppError extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
  const modules = {
    express: { Router: () => router }, "../../config/prisma": { prisma }, "../../shared/errors": { AppError },
    "../auth/middleware": { requireAuth() {}, requireRole: () => () => {}, requireVerifiedEmail() {} },
    "../catalog/interest-duplicates": { assertInterestNameAvailable: async () => {}, rethrowInterestCreateError: error => { throw error; } },
    "../catalog/interest-icons": { INTEREST_ICONS },
    "./interest-duplicates": { assertInterestNameAvailable: async () => {}, rethrowInterestCreateError: error => { throw error; } },
  };
  const source = readFileSync(new URL(sourcePath, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function("require", "exports", code)(name => { assert.ok(name in modules, name); return modules[name]; }, {});
  return handlers;
}
const response = () => ({ code: 200, status(code) { this.code = code; return this; }, json(body) { this.body = body; } });

test("admin chosen icon is stored and returned unchanged in the student catalog", async () => {
  let stored;
  const prisma = { interest: {
    create: async ({ data }) => (stored = { ...data, interestId: 10, isActive: true }),
    findMany: async () => [stored],
  } };
  const admin = routes("../src/features/administration/interests.routes.ts", prisma);
  const result = response();
  await admin["post /"]({ body: { name: "Basketball", category: "Sports", icon: "🏀" }, auth: { user: { userId: 1 } } }, result);
  assert.equal(result.code, 201); assert.equal(stored.icon, "🏀"); assert.equal(stored.createdByAdminId, 1);
  assert.equal(result.body.icon, "🏀");
  const catalog = routes("../src/features/catalog/interests.routes.ts", prisma);
  const student = response();
  await catalog["get /"]({ auth: { user: { role: "student", userId: 2 } } }, student);
  assert.equal(student.body.interests[0].icon, "🏀");
});
test("omitting an icon keeps existing admin API clients compatible", async () => {
  const prisma = { interest: { create: async ({ data }) => ({ ...data, interestId: 11, isActive: true }) } };
  const admin = routes("../src/features/administration/interests.routes.ts", prisma);
  const result = response();
  await admin["post /"]({ body: { name: "Reading" }, auth: { user: { userId: 1 } } }, result);
  assert.equal(result.code, 201); assert.equal(result.body.icon, null);
});
test("invalid icon values are rejected before any write", async () => {
  const admin = routes("../src/features/administration/interests.routes.ts", { interest: { create() { assert.fail("Must not write invalid icons"); } } });
  for (const icon of [null, "", 1, {}, "<script>", "not-an-icon"]) {
    await assert.rejects(admin["post /"]({ body: { name: "Reading", icon } }, response()), error => error.status === 400 && error.code === "VALIDATION_ERROR");
  }
});
