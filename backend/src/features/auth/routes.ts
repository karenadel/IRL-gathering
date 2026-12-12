import { Router } from "express";
import bcrypt from "bcryptjs";
import { env } from "../../config/env";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import {
  confirmVerificationCode,
  issueVerificationCode,
} from "./email-verification.service";
import { identityInclude, toIdentity, type UserWithIdentity } from "./identity";
import { requireAuth, type AuthContext } from "./middleware";
import { hashPassword, verifyPassword } from "./password";
import {
  completePasswordReset,
  requestPasswordReset,
  verifyPasswordResetCode,
} from "./password-reset.service";
import {
  loginRateLimit,
  otpSendRateLimit,
  passwordResetActionRateLimit,
  passwordResetRequestRateLimit,
} from "./rate-limit";
import { registerAccount } from "./registration.service";
import {
  clearSessionCookieOn,
  createSessionData,
  revokeSessionByToken,
  sessionTokenFrom,
  setSessionCookie,
} from "./session";
import {
  academicYearFrom,
  canonicalEmail,
  contactFrom,
  fullNameFrom,
  genderFrom,
  otpCodeFrom,
  passwordFrom,
  requiredString,
  requireFacultyEmail,
} from "./validation";

export const authRouter = Router();

// Used only to keep unknown-email and wrong-password timing similar.
const dummyPasswordHash = bcrypt.hashSync(
  "not-a-real-password-value",
  env.password.bcryptRounds,
);

function body(request: { body: unknown }): Record<string, unknown> {
  return request.body && typeof request.body === "object"
    ? (request.body as Record<string, unknown>)
    : {};
}

async function loadIdentity(userId: number): Promise<UserWithIdentity> {
  const user = await prisma.user.findUnique({
    where: { userId },
    include: identityInclude,
  });

  if (!user) throw new AppError(404, "NOT_FOUND", "Account not found");
  return user;
}

async function sendFirstCode(user: { userId: number; email: string }) {
  try {
    const result = await issueVerificationCode(user);
    return {
      status: "sent" as const,
      retryAfterSeconds: result.retryAfterSeconds,
    };
  } catch (error) {
    console.error(
      "Initial verification email failed",
      error instanceof Error ? error.message : error,
    );
    return { status: "failed" as const, retryAfterSeconds: 0 };
  }
}

authRouter.post("/register/student", async (request, response) => {
  const data = body(request);
  const email = canonicalEmail(data.email);
  requireFacultyEmail(email);

  const { user, session } = await registerAccount({
    email,
    fullName: fullNameFrom(data.fullName),
    passwordHash: await hashPassword(passwordFrom(data.password)),
    gender: genderFrom(data.gender),
    contact: contactFrom(data.contact),
    role: "student",
    academicYear: academicYearFrom(data.academicYear),
  });

  const emailVerification = await sendFirstCode(user);
  setSessionCookie(response, session);
  response.status(201).json({ user: toIdentity(user), emailVerification });
});

authRouter.post("/register/organizer", async (request, response) => {
  const data = body(request);
  const email = canonicalEmail(data.email);

  const { user, session } = await registerAccount({
    email,
    fullName: fullNameFrom(data.fullName),
    passwordHash: await hashPassword(passwordFrom(data.password)),
    gender: genderFrom(data.gender),
    contact: contactFrom(data.contact),
    role: "organizer",
  });

  const emailVerification = await sendFirstCode(user);
  setSessionCookie(response, session);
  response.status(201).json({ user: toIdentity(user), emailVerification });
});

authRouter.post("/register/moderator-request", async (request, response) => {
  const data = body(request);
  const email = canonicalEmail(data.email);

  const { user, session } = await registerAccount({
    email,
    fullName: fullNameFrom(data.fullName),
    passwordHash: await hashPassword(passwordFrom(data.password)),
    gender: genderFrom(data.gender),
    contact: contactFrom(data.contact),
    role: "moderator",
  });

  const emailVerification = await sendFirstCode(user);
  setSessionCookie(response, session);
  response.status(201).json({ user: toIdentity(user), emailVerification });
});

authRouter.post("/login", loginRateLimit, async (request, response) => {
  const data = body(request);
  const email = canonicalEmail(data.email);
  const password = typeof data.password === "string" ? data.password : "";

  const user = await prisma.user.findUnique({
    where: { email },
    include: identityInclude,
  });

  const passwordOk = await verifyPassword(
    password,
    user?.passwordHash ?? dummyPasswordHash,
  );

  if (!user || !passwordOk) {
    throw new AppError(
      401,
      "INVALID_CREDENTIALS",
      "Email or password is incorrect",
    );
  }

  if (user.accountState !== "active" || user.deletedAt) {
    throw new AppError(403, "ACCOUNT_SUSPENDED", "This account is not active");
  }

  const session = createSessionData();
  const createdSessions = await prisma.$queryRaw<{ sessionId: number }[]>`
    WITH locked_user AS (
      SELECT "userId"
      FROM "User"
      WHERE "userId" = ${user.userId}
        AND "passwordHash" = ${user.passwordHash}
        AND "accountState" = 'active'
        AND "deletedAt" IS NULL
      FOR UPDATE
    )
    INSERT INTO "Session" ("userId", "tokenHash", "expiresAt")
    SELECT "userId", ${session.tokenHash}, ${session.expiresAt}
    FROM locked_user
    RETURNING "sessionId"
  `;
  if (createdSessions.length !== 1) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
  }

  setSessionCookie(response, session);
  response.status(200).json({ user: toIdentity(user) });
});

authRouter.post("/logout", async (request, response) => {
  const token = sessionTokenFrom(request.headers.cookie);
  if (token) await revokeSessionByToken(token);

  clearSessionCookieOn(response);
  response.status(204).send();
});

authRouter.get("/me", requireAuth, (request, response) => {
  const auth = request.auth as AuthContext;
  response.status(200).json({ user: toIdentity(auth.user) });
});

authRouter.post("/email-verifications", requireAuth, otpSendRateLimit, async (request, response) => {
  const auth = request.auth as AuthContext;
  if (auth.user.emailVerifiedAt) {
    throw new AppError(409, "EMAIL_ALREADY_VERIFIED", "This email is already verified");
  }

    const result = await issueVerificationCode(auth.user);
    response.status(202).json({
      emailVerification: {
        status: "sent",
        retryAfterSeconds: result.retryAfterSeconds,
      },
    });
  },
);

authRouter.post(
  "/email-verifications/confirm",
  requireAuth,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const code = otpCodeFrom(body(request).code);

    await confirmVerificationCode(auth.user.userId, code);
    const user = await loadIdentity(auth.user.userId);
    response.status(200).json({ user: toIdentity(user) });
  },
);

authRouter.post("/change-password", requireAuth, async (request, response) => {
  const auth = request.auth as AuthContext;
  const data = body(request);
  const currentPassword =
    typeof data.currentPassword === "string" ? data.currentPassword : "";
  const newPassword = passwordFrom(data.newPassword);

  const ok = await verifyPassword(currentPassword, auth.user.passwordHash);
  if (!ok) {
    throw new AppError(
      400,
      "INVALID_PASSWORD",
      "Current password is incorrect",
    );
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({
      where: {
        userId: auth.user.userId,
        passwordHash: auth.user.passwordHash,
      },
      data: { passwordHash },
    });
    if (updated.count !== 1) {
      throw new AppError(409, "PASSWORD_CHANGED", "Password changed in another session");
    }
    await tx.$executeRaw`
      UPDATE "Session"
      SET "revokedAt" = clock_timestamp()
      WHERE "userId" = ${auth.user.userId} AND "revokedAt" IS NULL
    `;
  });

  clearSessionCookieOn(response);
  response.status(204).send();
});

authRouter.post(
  "/password-resets",
  passwordResetRequestRateLimit,
  async (request, response) => {
    const email = canonicalEmail(body(request).email);
    await requestPasswordReset(email);
    response.status(202).json({
      message: "If the address exists, a password reset code has been sent.",
    });
  },
);

authRouter.post(
  "/password-resets/verify",
  passwordResetActionRateLimit,
  async (request, response) => {
    const data = body(request);
    const resetToken = await verifyPasswordResetCode(
      canonicalEmail(data.email),
      otpCodeFrom(data.code),
    );
    response.status(200).json({ resetToken });
  },
);

authRouter.post(
  "/password-resets/confirm",
  passwordResetActionRateLimit,
  async (request, response) => {
    const data = body(request);
    const resetToken = requiredString(data.resetToken, "resetToken", 500);
    const passwordHash = await hashPassword(passwordFrom(data.newPassword));

    await completePasswordReset(resetToken, passwordHash);
    response.status(204).send();
  },
);
