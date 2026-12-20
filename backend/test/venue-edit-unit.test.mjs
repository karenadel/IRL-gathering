import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";

class AppError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
function load(path, modules) {
  const code = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  new Function("require", "exports", code)(name => {
    assert.ok(name in modules, `Unexpected dependency ${name}`); return modules[name];
  }, exports);
  return exports;
}
const validation = load("../src/features/auth/validation.ts", { "../../shared/errors": { AppError } });
function fixture(overrides = {}, duplicate = null) {
  let venue = { venueId: 4, createdByStudentId: 7, isActive: true, venueName: "Garden", address: "Old address",
    generalArea: "Giza", locationLink: "https://example.com", _count: { outings: 0 }, ...overrides };
  const calls = [];
  const tx = {
    $queryRaw: async () => { calls.push("lock"); },
    venue: {
      findUnique: async () => { calls.push("read"); return venue; },
      findFirst: async () => duplicate,
      update: async ({ data }) => { calls.push("write"); venue = { ...venue, ...data }; return venue; },
    },
  };
  const prisma = { ...tx, $transaction: callback => callback(tx) };
  const service = load("../src/features/catalog/venues.service.ts", {
    "../../config/prisma": { prisma }, "../../shared/errors": { AppError }, "../auth/validation": validation,
  });
  return { service, calls };
}
const body = { name: "New garden", address: "New address" };
test("owner edits an unused venue, clears optional fields and locks before checking usage", async () => {
  const { service, calls } = fixture();
  const saved = await service.updateStudentVenue(4, 7, body);
  assert.equal(saved.venueName, body.name); assert.equal(saved.address, body.address);
  assert.equal(saved.generalArea, null); assert.equal(saved.locationLink, null);
  assert.deepEqual(calls, ["lock", "read", "write"]);
});
test("another student cannot read exact editing details or edit the venue", async () => {
  const { service, calls } = fixture();
  await assert.rejects(service.getEditableVenue(4, 8), { code: "VENUE_NOT_OWNED" });
  await assert.rejects(service.updateStudentVenue(4, 8, body), { code: "VENUE_NOT_OWNED" });
  assert.ok(!calls.includes("write"));
});
test("used and inactive venues cannot be loaded for editing or changed", async () => {
  for (const state of [{ _count: { outings: 1 } }, { isActive: false }]) {
    const { service, calls } = fixture(state);
    await assert.rejects(service.getEditableVenue(4, 7), { code: "VENUE_IN_USE" });
    await assert.rejects(service.updateStudentVenue(4, 7, body), { code: "VENUE_IN_USE" });
    assert.ok(!calls.includes("write"));
  }
});
test("duplicate venues and invalid links cannot be saved", async () => {
  const { service, calls } = fixture({}, { venueId: 5 });
  await assert.rejects(service.updateStudentVenue(4, 7, body), { code: "VENUE_ALREADY_EXISTS" });
  await assert.rejects(service.updateStudentVenue(4, 7, { ...body, locationLink: "javascript:alert(1)" }), { code: "INVALID_LOCATION_LINK" });
  assert.ok(!calls.includes("write"));
});
