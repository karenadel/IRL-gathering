import { Router } from "express";
import { prisma } from "../../config/prisma";
import {
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from "../auth/middleware";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import { assertInterestNameAvailable, rethrowInterestCreateError } from "./interest-duplicates";
export const interestsRouter = Router();

interestsRouter.get(
  "/",
  requireAuth,
  requireRole("student", "administrator"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;

    const interests = await prisma.interest.findMany({
      // A student can still see names of interests already selected before an
      // admin deactivated them, without being allowed to select them anew.
      where: auth.user.role === "administrator" ? {} : {
        OR: [{ isActive: true }, { studentSelections: { some: { studentId: auth.user.userId } } }],
      },
      orderBy: { interestName: "asc" },
      select: {
        interestId: true,
        interestName: true,
        interestCategory: true,
        icon: true,
        isCustom: true,
        isActive: true,
        createdByStudentId: true,
      },
    });

    response.status(200).json({
      interests: interests.map((interest) => ({
        id: String(interest.interestId),
        name: interest.interestName,
        category: interest.interestCategory,
        icon: interest.icon,
        isCustom: interest.isCustom,
        isActive: interest.isActive,
        canDelete:
          interest.isCustom && interest.createdByStudentId === auth.user.userId,
      })),
    });
  },
);

/*
Flow:
1. The student enters a custom interest.
2. Validate its name and category.
3. Make sure that the interest does not already exist.
4. Create it and mark it as custom.
5. Return its ID to the frontend.
*/

interestsRouter.post(
  "/custom",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const body = request.body as Record<string, unknown> | undefined;
    //get the interest name and category from the body
    const name = typeof body?.name === "string" ? body.name.trim() : "";

    const category =
      typeof body?.category === "string" ? body.category.trim() : "";

    if (name.length < 2 || name.length > 100) {
      throw new AppError(
        400,
        "INVALID_INTEREST_NAME",
        "Interest name must be between 2 and 100 characters",
      );
    }

    if (category.length > 100) {
      throw new AppError(
        400,
        "INVALID_INTEREST_CATEGORY",
        "Interest category cannot exceed 100 characters",
      );
    }

    await assertInterestNameAvailable(name);

    const interest = await prisma.interest.create({
      data: {
        interestName: name,
        interestCategory: category || null,
        isCustom: true,
        createdByStudentId: auth.user.userId,
      },
      select: {
        interestId: true,
        interestName: true,
        interestCategory: true,
        icon: true,
        isCustom: true,
      },
    }).catch(rethrowInterestCreateError);

    response.status(201).json({
      id: String(interest.interestId),
      name: interest.interestName,
      category: interest.interestCategory,
      isCustom: interest.isCustom,
    });
  },
);

/**
 * Flow:
  * 1. The student selects the unused custom interest they want to remove.
 * 2. Verify that it is a custom interest created by that student.
 * 3. Check whether it is used by any student or outing.
 * 4. If it is in use, prevent deletion; otherwise, delete it.
 */

interestsRouter.delete(
  "/custom/:interestId",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const interestId = Number(request.params.interestId);

    if (!Number.isInteger(interestId) || interestId <= 0) {
      throw new AppError(
        400,
        "INVALID_INTEREST_ID",
        "Interest ID must be a positive integer",
      );
    }

    const interest = await prisma.interest.findUnique({
      where: { interestId },
      select: {
        isCustom: true,
        createdByStudentId: true,
        _count: {
          select: {
            studentSelections: true,
            outings: true,
          },
        },
      },
    });

    if (!interest) {
      throw new AppError(404, "INTEREST_NOT_FOUND", "Interest does not exist");
    }

    if (
      !interest.isCustom ||
      interest.createdByStudentId !== auth.user.userId
    ) {
      throw new AppError(
        403,
        "INTEREST_DELETE_FORBIDDEN",
        "You can only delete custom interests created by you",
      );
    }

    if (interest._count.studentSelections > 0 || interest._count.outings > 0) {
      throw new AppError(
        409,
        "INTEREST_IN_USE",
        "This interest cannot be deleted while it is in use",
      );
    }

    await prisma.interest.delete({
      where: { interestId },
    });

    response.status(204).send();
  },
);
