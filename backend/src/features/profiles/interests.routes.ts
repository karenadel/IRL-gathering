import { Router } from "express";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireRole, requireVerifiedEmail } from "../auth/middleware";
import { interestIdsFrom } from "../auth/validation";

export const profileRouter = Router();

profileRouter.put(
  "/me/interests",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const interestIds = interestIdsFrom(
      (request.body as Record<string, unknown> | undefined)?.interestIds,
    );

    const found = await prisma.interest.findMany({
      where: { interestId: { in: interestIds } },
      select: { interestId: true },
    });

    if (found.length !== interestIds.length) {
      throw new AppError(400, "UNKNOWN_INTEREST", "One or more interests do not exist");
    }

    await prisma.$transaction(async (tx) => {
      await tx.studentInterest.deleteMany({ where: { studentId: auth.user.userId } });

      if (interestIds.length > 0) {
        await tx.studentInterest.createMany({
          data: interestIds.map((interestId) => ({
            studentId: auth.user.userId,
            interestId,
          })),
        });
      }

      await tx.student.update({
        where: { userId: auth.user.userId },
        data: { onboardingCompletedAt: new Date() },
      });
    });

    response.status(200).json({
      interestIds: interestIds.map(String),
      onboardingComplete: true,
    });
  },
);
