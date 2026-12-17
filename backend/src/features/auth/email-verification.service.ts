import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "../../config/env";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import { sendMail, verificationEmail } from "./mailer";
import { renderOtpEmail } from "./otp-email.template";
import { hmacHex } from "./tokens";

function hashCode(userId: number, challengeId: string, email: string, code: string): string {
    return hmacHex(env.otp.secret, `${userId}:${challengeId}:${email}:${code}`);
}

function codesMatch(expected: string, actual: string): boolean {
    const a = Buffer.from(expected, "hex");
    const b = Buffer.from(actual, "hex");
    return a.length === b.length && timingSafeEqual(a, b); //
}

/**
 * Creates or replaces the current challenge and sends the code.
 * The previous code stops working as soon as the row is replaced.
 */
export async function issueVerificationCode(user: {
    userId: number;
    email: string;
}): Promise<{ retryAfterSeconds: number }> {
    const now = new Date();
    const challengeId = randomBytes(16).toString("hex");  //just a unique ID for one specific OTP attempt.
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0"); //6 digits for opt
    const expiresAt = new Date(now.getTime() + env.otp.ttlMinutes * 60 * 1000);

    await prisma.$transaction(async (tx) => {
        // The User row is the serialization point for resend and confirmation.
        await tx.$queryRaw`SELECT "userId" FROM "User" WHERE "userId" = ${user.userId} FOR UPDATE`;
        const account = await tx.user.findUniqueOrThrow({
            where: { userId: user.userId },
            select: { email: true, emailVerifiedAt: true },
        });
        if (account.emailVerifiedAt || account.email !== user.email) {
            throw new AppError(409, "EMAIL_ALREADY_VERIFIED", "Email is already verified or changed");
        }
        const existing = await tx.emailVerification.findUnique({
            where: { userId: user.userId },
        });
        if (existing && !existing.consumedAt) {
            const elapsed = now.getTime() - existing.lastSentAt.getTime();
            const cooldownMs = env.otp.resendSeconds * 1000;
            if (elapsed < cooldownMs) {
                throw new AppError(
                    429,
                    "TOO_MANY_REQUESTS",
                    `Wait ${Math.ceil((cooldownMs - elapsed) / 1000)} seconds before requesting another code`,
                );
            }
        }
        await tx.emailVerification.upsert({
            where: { userId: user.userId },
            create: {
                userId: user.userId,
                challengeId,
                email: user.email,
                codeHash: hashCode(user.userId, challengeId, user.email, code),
                createdAt: now,
                lastSentAt: now,
                expiresAt,
            },
            update: {
                challengeId,
                email: user.email,
                codeHash: hashCode(user.userId, challengeId, user.email, code),
                createdAt: now,
                lastSentAt: now,
                expiresAt,
                failedAttempts: 0,
                consumedAt: null,
            },
        });
    });

    try {
        await sendMail({
            to: user.email,
            subject: "Your IRL verification code",
            text: verificationEmail(code),
            html: renderOtpEmail({ code, expiresInMinutes: env.otp.ttlMinutes, purpose: "verification" }),
        });
    } catch (error) {
        // Only invalidate this particular challenge; a concurrent newer resend
        // must not be consumed by a failure of the earlier delivery.
        await prisma.emailVerification.updateMany({
            where: { userId: user.userId, challengeId, consumedAt: null },
            data: { consumedAt: new Date() },
        });
        throw error;
    }

    return { retryAfterSeconds: env.otp.resendSeconds };
}

type ChallengeRow = {
    challengeId: string;
    email: string;
    codeHash: string;
    expiresAt: Date;
    failedAttempts: number;
    consumedAt: Date | null;
};

type ConfirmOutcome =
    | { ok: true }
    | { ok: false; code: string; message: string };

/**
 * Confirms the current challenge. Wrong-attempt increments commit, so a
 * rejected code still counts against the attempt limit.
 */
export async function confirmVerificationCode(
    userId: number,
    code: string,
): Promise<void> {
    const outcome = await prisma.$transaction<ConfirmOutcome>(async (tx) => {
        await tx.$queryRaw`SELECT "userId" FROM "User" WHERE "userId" = ${userId} FOR UPDATE`;
        const rows = await tx.$queryRaw<ChallengeRow[]>`
      SELECT "challengeId", "email", "codeHash", "expiresAt", "failedAttempts", "consumedAt"
      FROM "EmailVerification"
      WHERE "userId" = ${userId}
      FOR UPDATE
    `;

        const challenge = rows[0];
        const invalid: ConfirmOutcome = {
            ok: false,
            code: "INVALID_OR_EXPIRED_CODE",
            message: "The verification code is invalid or expired",
        };

        if (!challenge || challenge.consumedAt) return invalid;
        if (challenge.expiresAt.getTime() <= Date.now()) return invalid;
        const account = await tx.user.findUniqueOrThrow({
            where: { userId },
            select: { email: true, emailVerifiedAt: true },
        });
        if (account.email !== challenge.email || account.emailVerifiedAt) return invalid;
        if (challenge.failedAttempts >= env.otp.maxAttempts) {
            return {
                ok: false,
                code: "TOO_MANY_ATTEMPTS",
                message: "Too many incorrect attempts. Request a new code",
            };
        }

        const expected = hashCode(
            userId,
            challenge.challengeId,
            challenge.email,
            code,
        );

        if (!codesMatch(expected, challenge.codeHash)) {
            await tx.emailVerification.update({
                where: { userId },
                data: { failedAttempts: { increment: 1 } },
            });
            return invalid;
        }

        const now = new Date();
        await tx.emailVerification.update({
            where: { userId },
            data: { consumedAt: now },
        });
        await tx.user.update({
            where: { userId },
            data: { emailVerifiedAt: now },
        });

        return { ok: true };
    });

    if (!outcome.ok) {
        throw new AppError(400, outcome.code, outcome.message);
    }
}
