import bcrypt from "bcryptjs";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors";

// bcryptjs accepts malformed hashes with a false result; reject bad setup
// explicitly so operators never mistake a missing/invalid secret for a bad entry.
const BCRYPT_HASH = /^\$2[aby]\$(?:1[2-9]|2\d|3[01])\$[./A-Za-z0-9]{53}$/;

export async function verifyOwnerDeletionPassword(
  supplied: unknown,
  configuredHash: string | undefined,
): Promise<void> {
  if (!configuredHash || !BCRYPT_HASH.test(configuredHash)) {
    throw new AppError(503, "DELETION_PASSWORD_NOT_CONFIGURED", "Account deletion is unavailable");
  }

  // Do not accept bcrypt's silent truncation past 72 bytes.
  if (
    typeof supplied !== "string" ||
    supplied.length < env.password.minLength ||
    Buffer.byteLength(supplied, "utf8") > env.password.maxBytes
  ) {
    throw new AppError(403, "INVALID_DELETION_PASSWORD", "Deletion password is incorrect");
  }

  let matches: boolean;
  try {
    matches = await bcrypt.compare(supplied, configuredHash);
  } catch {
    throw new AppError(503, "DELETION_PASSWORD_NOT_CONFIGURED", "Account deletion is unavailable");
  }
  if (!matches) {
    throw new AppError(403, "INVALID_DELETION_PASSWORD", "Deletion password is incorrect");
  }
}

/** Only the server supplies the private hash; no route may take it from a request. */
export async function requireOwnerDeletionPassword(supplied: unknown): Promise<void> {
  await verifyOwnerDeletionPassword(supplied, env.accountDeletionPasswordHash);
}
