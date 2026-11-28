import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import { identityInclude } from "./identity";
import { createSessionData } from "./session";

export type RegistrationInput = {
  email: string;
  fullName: string;
  passwordHash: string;
  gender: string;
  contact: string;
  role: "student" | "organizer" | "moderator";
  academicYear?: number;
};

// Create the User, role profile, and Session together so partial accounts are not saved.
export async function registerAccount(input: RegistrationInput) {
  const session = createSessionData();

  try {
    const user = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { email: input.email } });
      if (existing) {
        throw new AppError(409, "EMAIL_TAKEN", "An account with this email already exists");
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
      (typeof error === "object" && error !== null && "code" in error && error.code === "P2002")
    ) {
      if (error instanceof AppError) throw error;
      throw new AppError(409, "EMAIL_TAKEN", "An account with this email already exists");
    }

    throw error;
  }
}
