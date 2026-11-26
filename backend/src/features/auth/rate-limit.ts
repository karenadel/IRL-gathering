import { prisma } from "../../config/prisma";

export type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

/**
 * Fixed-window counter shared through PostgreSQL. Safe for concurrent
 * first-use because the upsert is a single atomic statement.
 */
export async function consumeRateLimit(
  bucketKey: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + windowMs);
  const windowStart = new Date(now.getTime() - windowMs);

  const rows = await prisma.$queryRaw<{ attemptCount: number; windowStartedAt: Date }[]>`
    INSERT INTO "AuthRateLimit" ("bucketKey", "attemptCount", "windowStartedAt", "expiresAt")
    VALUES (${bucketKey}, 1, ${now}, ${expiresAt})
    ON CONFLICT ("bucketKey") DO UPDATE SET
      "attemptCount" = CASE
        WHEN "AuthRateLimit"."windowStartedAt" <= ${windowStart} THEN 1
        ELSE "AuthRateLimit"."attemptCount" + 1
      END,
      "windowStartedAt" = CASE
        WHEN "AuthRateLimit"."windowStartedAt" <= ${windowStart} THEN ${now}
        ELSE "AuthRateLimit"."windowStartedAt"
      END,
      "expiresAt" = CASE
        WHEN "AuthRateLimit"."windowStartedAt" <= ${windowStart} THEN ${expiresAt}
        ELSE "AuthRateLimit"."expiresAt"
      END
    RETURNING "attemptCount", "windowStartedAt"
  `;

  const row = rows[0];
  if (!row) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const resetAt = new Date(row.windowStartedAt.getTime() + windowMs);
  return {
    allowed: row.attemptCount <= limit,
    retryAfterSeconds: Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 1000)),
  };
}
