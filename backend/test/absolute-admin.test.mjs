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
  throw new Error("Absolute-admin tests require a distinct isolated test database");
}

test("one explicitly designated admin; a second designation is rejected by the database", async () => {
  const client = new pg.Client({ connectionString: testUrl });
  await client.connect();
  try {
    const { rows } = await client.query(`
      SELECT a."userId", u.email FROM "Administrator" a
      JOIN "User" u ON u."userId" = a."userId"
      WHERE a."isAbsolute" = true
    `);
    assert.equal(rows.length, 1, "the test DB must have exactly one designated absolute admin");
    // Set TEST_ABSOLUTE_ADMIN_EMAIL when designating a different isolated
    // database; the default records the email chosen for this test database.
    const expectedEmail =
      process.env.TEST_ABSOLUTE_ADMIN_EMAIL ?? "admin.verify.58a2e5257176@irlg.test";
    assert.equal(rows[0].email, expectedEmail);
    const regular = await client.query('SELECT "userId" FROM "Administrator" WHERE "isAbsolute" = false LIMIT 1');
    assert.equal(regular.rowCount, 1, "need a regular administrator for the uniqueness check");
    await client.query("BEGIN");
    try {
      await assert.rejects(
        client.query('UPDATE "Administrator" SET "isAbsolute" = true WHERE "userId" = $1', [regular.rows[0].userId]),
        (error) => error.code === "23505",
      );
    } finally {
      await client.query("ROLLBACK");
    }
    const after = await client.query('SELECT count(*)::int AS total FROM "Administrator" WHERE "isAbsolute" = true');
    assert.equal(after.rows[0].total, 1);
  } finally {
    await client.end();
  }
});
