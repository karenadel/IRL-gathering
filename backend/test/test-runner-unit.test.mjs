import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { root, requireDisposableDatabase, databaseIdentity } from "../../scripts/test-env.mjs";
import { roles, suites } from "../../scripts/test-manifest.mjs";

const run = args => spawnSync(process.execPath, [path.join(root, "scripts/test-project.mjs"), ...args], { encoding: "utf8", timeout: 10_000, windowsHide: true });
test("Every role has a nonempty plan without building or connecting to the database", () => {
  for (const role of roles) {
    const result = run(["--role", role, "--plan"]);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, new RegExp(`role=${role}`));
    assert.match(result.stdout, /integration/);
    for (const suite of suites.filter(s => s.roles.includes(role))) assert.ok(result.stdout.includes(suite.file));
  }
});
test("Runner rejects unknown roles, arguments and suites rather than passing an empty run", () => {
  for (const args of [["--role", "unknown"], ["--role"], ["--typo"], ["--suite", "missing.test.mjs"], ["--unit", "--suite", "auth.test.mjs"]]) {
    assert.notEqual(run(args).status, 0);
  }
});
test("Disposable database guard rejects missing flags and pooled aliases of the same database", () => {
  const names = ["DATABASE_URL", "TEST_DATABASE_URL", "TEST_DATABASE_ISOLATED", "IRL_TEST_DISPOSABLE"];
  const old = Object.fromEntries(names.map(name => [name, process.env[name]]));
  try {
    process.env.DATABASE_URL = "postgresql://unused@ep-sample.example.test:5432/live";
    process.env.TEST_DATABASE_URL = "postgresql://unused@ep-sample-pooler.example.test/live";
    process.env.TEST_DATABASE_ISOLATED = "yes"; process.env.IRL_TEST_DISPOSABLE = "yes";
    assert.equal(databaseIdentity(process.env.DATABASE_URL), databaseIdentity(process.env.TEST_DATABASE_URL));
    assert.throws(requireDisposableDatabase, /distinct/);
    process.env.TEST_DATABASE_URL = "postgresql://unused@ep-sample.example.test/test_only";
    delete process.env.IRL_TEST_DISPOSABLE;
    assert.throws(requireDisposableDatabase, /disposable/);
    process.env.IRL_TEST_DISPOSABLE = "yes";
    delete process.env.TEST_DATABASE_ISOLATED;
    assert.throws(requireDisposableDatabase, /distinct/);
    process.env.TEST_DATABASE_ISOLATED = "yes";
    assert.doesNotThrow(requireDisposableDatabase);
  } finally {
    for (const name of names) if (old[name] === undefined) delete process.env[name]; else process.env[name] = old[name];
  }
});
