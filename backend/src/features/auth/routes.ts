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
import { consumeRateLimit } from "./rate-limit";
import {
  clearSessionCookieOn,
  createSessionData,
  revokeSessionByToken,
  sessionTokenFrom,
  setSessionCookie,
} from "./session";
import { sha256Hex } from "./tokens";
import {
  academicYearFrom,
  canonicalEmail,
  contactFrom,
  fullNameFrom,
  genderFrom,
  otpCodeFrom,
  passwordFrom,
  requireFacultyEmail,
} from "./validation";

export const authRouter = Router();

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LIMIT_PER_ACCOUNT = 5;
const LOGIN_LIMIT_PER_IP = 30;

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

type RegistrationInput = {
  email: string;
  fullName: string;
  passwordHash: string;
  gender: string;
  contact: string;
  role: "student" | "organizer" | "moderator";
  academicYear?: number;
};

async function registerAccount(input: RegistrationInput) {
  const session = createSessionData();

  try {
    const user = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { email: input.email },
      });
      if (existing) {
        throw new AppError(
          409,
          "EMAIL_TAKEN",
          "An account with this email already exists",
        );
      }

      const created = await tx.user.create({
        data: {
          fullName: input.fullName,
          email: input.email,
          passwordHash: input.passwordHash,
          gender: input.gender,
          contact: input.contact,
          role: input.role,
        },
      });

      if (input.role === "student") {
        await tx.student.create({
          data: {
            userId: created.userId,
            academicYear: input.academicYear ?? 1,
          },
        });
      } else if (input.role === "organizer") {
        await tx.organizer.create({ data: { userId: created.userId } });
      } else {
        await tx.moderator.create({
          data: { userId: created.userId, approvalStatus: "pending" },
        });
      }

      await tx.session.create({
        data: {
          userId: created.userId,
          tokenHash: session.tokenHash,
          expiresAt: session.expiresAt,
        },
      });

      return tx.user.findUniqueOrThrow({
        where: { userId: created.userId },
        include: identityInclude,
      });
    });

    return { user, session };
  } catch (error) {
    if (
      error instanceof AppError ||
      (typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002")
    ) {
      if (error instanceof AppError) throw error;
      throw new AppError(
        409,
        "EMAIL_TAKEN",
        "An account with this email already exists",
      );
    }

    throw error;
  }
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

authRouter.post("/login", async (request, response) => {
  const data = body(request);
  const email = canonicalEmail(data.email);
  const password = typeof data.password === "string" ? data.password : "";

  const accountLimit = await consumeRateLimit(
    `login:account:${sha256Hex(email)}`,
    LOGIN_LIMIT_PER_ACCOUNT,
    LOGIN_WINDOW_MS,
  );
  const ipLimit = await consumeRateLimit(
    `login:ip:${sha256Hex(request.ip ?? "unknown")}`,
    LOGIN_LIMIT_PER_IP,
    LOGIN_WINDOW_MS,
  );

  if (!accountLimit.allowed || !ipLimit.allowed) {
    throw new AppError(
      429,
      "TOO_MANY_REQUESTS",
      "Too many login attempts. Try again later",
    );
  }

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

  if (user.accountState !== "active") {
    throw new AppError(403, "ACCOUNT_SUSPENDED", "This account is not active");
  }

  const session = createSessionData();
  await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<
      { accountState: string; passwordHash: string }[]
    >`
      SELECT "accountState", "passwordHash" FROM "User"
      WHERE "userId" = ${user.userId} FOR UPDATE
    `;
    if (rows[0]?.accountState !== "active") {
      throw new AppError(
        403,
        "ACCOUNT_SUSPENDED",
        "This account is not active",
      );
    }
    if (rows[0].passwordHash !== user.passwordHash) {
      throw new AppError(
        401,
        "INVALID_CREDENTIALS",
        "Email or password is incorrect",
      );
    }
    await tx.session.create({
      data: {
        userId: user.userId,
        tokenHash: session.tokenHash,
        expiresAt: session.expiresAt,
      },
    });
  });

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

authRouter.post(
  "/email-verifications",
  requireAuth,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    if (auth.user.emailVerifiedAt) {
      throw new AppError(
        409,
        "EMAIL_ALREADY_VERIFIED",
        "This email is already verified",
      );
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
    const rows = await tx.$queryRaw<{ passwordHash: string }[]>`
      SELECT "passwordHash" FROM "User"
      WHERE "userId" = ${auth.user.userId} FOR UPDATE
    `;
    if (rows[0]?.passwordHash !== auth.user.passwordHash) {
      throw new AppError(
        409,
        "PASSWORD_CHANGED",
        "Password changed in another session",
      );
    }
    await tx.user.update({
      where: { userId: auth.user.userId },
      data: { passwordHash },
    });
    await tx.session.updateMany({
      where: { userId: auth.user.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  });

  clearSessionCookieOn(response);
  response.status(204).send();
});
