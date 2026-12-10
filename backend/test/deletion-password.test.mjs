import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcryptjs";

// The guard is unit-tested without connecting to any database or exposing an
// owner's real credential. The configured value is captured at module load.
const password = "Test-only owner password! 42";
const hash = await bcrypt.hash(password, 12);
process.env.DATABASE_URL ??= "postgresql://example.invalid/unused";
process.env.ACCOUNT_DELETION_PASSWORD_HASH = hash;
const { verifyOwnerDeletionPassword, requireOwnerDeletionPassword } =
  await import("../dist/src/features/administration/deletion-password.js");

const rejectsWith = (code, status) => (error) =>
  error.code === code &&
  error.status === status &&
  !error.message.includes(password) &&
  !error.message.includes(hash);

test("valid owner password works with the private configured hash", async () => {
  await assert.doesNotReject(requireOwnerDeletionPassword(password));
  await assert.doesNotReject(verifyOwnerDeletionPassword(password, hash));
});

test("missing, plaintext, malformed and weak configuration fail closed", async () => {
  for (const badHash of [undefined, "", password, "$2b$12$invalid", await bcrypt.hash(password, 4)]) {
    await assert.rejects(
      verifyOwnerDeletionPassword(password, badHash),
      rejectsWith("DELETION_PASSWORD_NOT_CONFIGURED", 503),
    );
  }
});

test("wrong, missing, short and bcrypt-truncated inputs never pass", async () => {
  for (const supplied of [
    "Another test-only password!",
    "",
    null,
    123,
    password.slice(0, 8),
    `${password}${"x".repeat(73)}`,
  ]) {
    await assert.rejects(
      verifyOwnerDeletionPassword(supplied, hash),
      rejectsWith("INVALID_DELETION_PASSWORD", 403),
    );
  }
});

test("rotation replaces the accepted password without changing app accounts", async () => {
  const replacement = "Another private owner password! 7";
  const newHash = await bcrypt.hash(replacement, 12);
  await assert.doesNotReject(verifyOwnerDeletionPassword(replacement, newHash));
  await assert.rejects(
    verifyOwnerDeletionPassword(password, newHash),
    rejectsWith("INVALID_DELETION_PASSWORD", 403),
  );
});
