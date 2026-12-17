import { randomInt, timingSafeEqual } from "node:crypto";
import { env } from "../../config/env";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import { passwordResetEmail, sendMail } from "./mailer";
import { renderOtpEmail } from "./otp-email.template";
import { hmacHex, randomToken, sha256Hex } from "./tokens";

function codeHash(userId: number, email: string, code: string): string {
  return hmacHex(env.otp.secret, `password-reset:${userId}:${email}:${code}`);
}

function hashesMatch(expected: string, actual: string): boolean {
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(actual, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { userId: true, email: true, deletedAt: true },
  });

  if (!user) {
    throw new AppError(404, "EMAIL_NOT_FOUND", "This email is not registered.");
  }

  // Keep deleted accounts silent so deletion privacy is preserved.
  if (user.deletedAt) return;

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const expiresAt = new Date(Date.now() + env.otp.ttlMinutes * 60 * 1000);

  const reset = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ userId: number }[]>`
      SELECT "userId" FROM "User" WHERE "userId" = ${user.userId} FOR UPDATE
    `;
    if (locked.length !== 1) return null;
    const currentUser = await tx.user.findUniqueOrThrow({
      where: { userId: user.userId },
      select: { deletedAt: true },
    });
    if (currentUser.deletedAt) return null;

    const latest = await tx.passwordReset.findFirst({
      where: { userId: user.userId, consumedAt: null },
      orderBy: { createdAt: "desc" },
    });
    const cooldownMs = env.otp.resendSeconds * 1000;
    if (latest && Date.now() - latest.createdAt.getTime() < cooldownMs) return null;

    await tx.passwordReset.updateMany({
      where: { userId: user.userId, consumedAt: null },
      data: { consumedAt: new Date() },
    });

    return tx.passwordReset.create({
      data: {
        userId: user.userId,
        tokenHash: codeHash(user.userId, user.email, code),
        expiresAt,
      },
    });
  });
  if (!reset) return;

  try {
    await sendMail({
      to: user.email,
      subject: "Reset your IRL password",
      text: passwordResetEmail(code),
      html: renderOtpEmail({ code, expiresInMinutes: env.otp.ttlMinutes, purpose: "password-reset" }),
    });
  } catch (error) {
    await prisma.passwordReset.updateMany({
      where: { passwordResetId: reset.passwordResetId, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    console.error("Password reset email failed", error instanceof Error ? error.message : error);
  }
}

export async function verifyPasswordResetCode(
  email: string,
  code: string,
): Promise<string> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { userId: true, email: true, deletedAt: true },
  });
  if (!user || user.deletedAt) {
    throw new AppError(400, "INVALID_OR_EXPIRED_CODE", "The reset code is invalid or expired");
  }

  const reset = await prisma.passwordReset.findFirst({
    where: { userId: user.userId, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  const expected = reset ? codeHash(user.userId, user.email, code) : "";

  if (
    !reset ||
    reset.expiresAt.getTime() <= Date.now() ||
    !hashesMatch(expected, reset.tokenHash)
  ) {
    throw new AppError(400, "INVALID_OR_EXPIRED_CODE", "The reset code is invalid or expired");
  }

  const resetToken = randomToken();
  const updated = await prisma.passwordReset.updateMany({
    where: {
      passwordResetId: reset.passwordResetId,
      tokenHash: reset.tokenHash,
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    data: {
      tokenHash: sha256Hex(resetToken),
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + env.otp.ttlMinutes * 60 * 1000),
    },
  });
  if (updated.count !== 1) {
    throw new AppError(400, "INVALID_OR_EXPIRED_CODE", "The reset code is invalid or expired");
  }

  return resetToken;
}

export async function completePasswordReset(
  resetToken: string,
  passwordHash: string,
): Promise<void> {
  const reset = await prisma.passwordReset.findUnique({
    where: { tokenHash: sha256Hex(resetToken) },
  });
  if (!reset || reset.consumedAt || reset.expiresAt.getTime() <= Date.now()) {
    throw new AppError(400, "INVALID_OR_EXPIRED_RESET", "The password reset has expired");
  }

  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT "userId" FROM "User" WHERE "userId" = ${reset.userId} FOR UPDATE
    `;
    const user = await tx.user.findUniqueOrThrow({
      where: { userId: reset.userId },
      select: { deletedAt: true },
    });
    if (user.deletedAt) {
      throw new AppError(400, "INVALID_OR_EXPIRED_RESET", "The password reset has expired");
    }
    const consumed = await tx.passwordReset.updateMany({
      where: {
        passwordResetId: reset.passwordResetId,
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { consumedAt: new Date() },
    });
    if (consumed.count !== 1) {
      throw new AppError(400, "INVALID_OR_EXPIRED_RESET", "The password reset has expired");
    }

    await tx.user.update({
      where: { userId: reset.userId },
      data: { passwordHash },
    });
    await tx.$executeRaw`
      UPDATE "Session"
      SET "revokedAt" = clock_timestamp()
      WHERE "userId" = ${reset.userId} AND "revokedAt" IS NULL
    `;
  });
}
