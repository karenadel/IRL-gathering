import assert from "node:assert/strict";
import test from "node:test";
import "dotenv/config";
import pg from "pg";

const { TEST_DATABASE_URL: testUrl, DATABASE_URL: normalUrl, TEST_DATABASE_ISOLATED: isolated } = process.env;
const identity = (url) => {
  const parsed = new URL(url);
  return `${parsed.hostname.replace(/-pooler(?=\.)/, "").toLowerCase()}:${parsed.port}${parsed.pathname}:${parsed.searchParams.get("schema") ?? "public"}`;
};
if (isolated !== "yes" || !testUrl || !normalUrl || identity(testUrl) === identity(normalUrl)) {
  throw new Error("Deletion audit tests require a distinct isolated test database");
}

test("deletion audit is paired, tied to an admin, and cannot be reactivated", async () => {
  const client = new pg.Client({ connectionString: testUrl });
  await client.connect();
  try {
    const { rows: admins } = await client.query(
      'SELECT "userId" FROM "Administrator" WHERE "isAbsolute" = true',
    );
    assert.equal(admins.length, 1, "test DB must have the designated absolute admin");
    const { rows: students } = await client.query(`
      SELECT "userId" FROM "User"
      WHERE role = 'student' AND "deletedAt" IS NULL LIMIT 1
    `);
    assert.equal(students.length, 1, "need an existing student for the rollback-only check");
    const userId = students[0].userId;
    const adminId = admins[0].userId;

    await client.query("BEGIN");
    try {
      const { rows: before } = await client.query(
        'SELECT "accountState", "deletedAt", "deletedByAdminId" FROM "User" WHERE "userId" = $1',
        [userId],
      );
      // Existing deactivation is not equivalent to deletion.
      await client.query(
        'UPDATE "User" SET "accountState" = $2 WHERE "userId" = $1',
        [userId, "deactivated"],
      );
      const { rows: deactivated } = await client.query(
        'SELECT "deletedAt", "deletedByAdminId" FROM "User" WHERE "userId" = $1',
        [userId],
      );
      assert.equal(deactivated[0].deletedAt, null);
      assert.equal(deactivated[0].deletedByAdminId, null);

      await client.query("SAVEPOINT missing_actor");
      try {
        await assert.rejects(
          client.query('UPDATE "User" SET "deletedAt" = CURRENT_TIMESTAMP WHERE "userId" = $1', [userId]),
          (error) => error.code === "23514",
        );
      } finally {
        await client.query("ROLLBACK TO SAVEPOINT missing_actor");
        await client.query("RELEASE SAVEPOINT missing_actor");
      }
      const { rows: marked } = await client.query(`
        UPDATE "User" SET "accountState" = 'deactivated',
          "deletedAt" = CURRENT_TIMESTAMP, "deletedByAdminId" = $2
        WHERE "userId" = $1 RETURNING "deletedAt", "deletedByAdminId"
      `, [userId, adminId]);
      assert.ok(marked[0].deletedAt instanceof Date);
      assert.equal(marked[0].deletedByAdminId, adminId);

      for (const [sql, params, expectedCode] of [
        ['UPDATE "User" SET "accountState" = $2 WHERE "userId" = $1', [userId, "active"], "23514"],
        ['UPDATE "User" SET "deletedByAdminId" = NULL WHERE "userId" = $1', [userId], "23514"],
        ['UPDATE "User" SET "deletedByAdminId" = $2 WHERE "userId" = $1', [userId, -1], "23503"],
      ]) {
        await client.query("SAVEPOINT invalid_change");
        try {
          await assert.rejects(client.query(sql, params), (error) => error.code === expectedCode);
        } finally {
          await client.query("ROLLBACK TO SAVEPOINT invalid_change");
          await client.query("RELEASE SAVEPOINT invalid_change");
        }
      }

      await client.query("ROLLBACK");
      const { rows: after } = await client.query(
        'SELECT "accountState", "deletedAt", "deletedByAdminId" FROM "User" WHERE "userId" = $1',
        [userId],
      );
      assert.deepEqual(after[0], before[0], "the test must not persist deletion");
    } finally {
      // Also roll back if an assertion fails midway.
      await client.query("ROLLBACK");
    }
  } finally {
    await client.end();
  }
});
