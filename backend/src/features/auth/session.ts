import type { Response } from "express";
import { env } from "../../config/env";
import { prisma } from "../../config/prisma";
import {
  clearSessionCookie,
  parseCookies,
  randomToken,
  serializeSessionCookie,
  sha256Hex,
} from "./tokens";

export type CreatedSession = {
  token: string;
  expiresAt: Date;
};

export function createSessionData(): CreatedSession & { tokenHash: string } {
  const token = randomToken();
  const expiresAt = new Date(
    Date.now() + env.session.ttlDays * 24 * 60 * 60 * 1000,
  );

  return { token, tokenHash: sha256Hex(token), expiresAt };
}

export function setSessionCookie(response: Response, session: CreatedSession): void {
  response.setHeader(
    "Set-Cookie",
    serializeSessionCookie(env.session.cookieName, session.token, {
      maxAgeSeconds: Math.max(
        0,
        Math.floor((session.expiresAt.getTime() - Date.now()) / 1000),
      ),
      secure: env.session.secure,
    }),
  );
}

export function clearSessionCookieOn(response: Response): void {
  response.setHeader(
    "Set-Cookie",
    clearSessionCookie(env.session.cookieName, env.session.secure),
  );
}

export function sessionTokenFrom(cookieHeader: string | undefined): string | null {
  const token = parseCookies(cookieHeader)[env.session.cookieName];
  return token && token.length > 0 ? token : null;
}

export async function revokeSessionByToken(token: string): Promise<void> {
  const tokenHash = sha256Hex(token);
  // Use the database clock so revocation cannot precede its DB-created session.
  await prisma.$executeRaw`
    UPDATE "Session"
    SET "revokedAt" = clock_timestamp()
    WHERE "tokenHash" = ${tokenHash} AND "revokedAt" IS NULL
  `;
}
