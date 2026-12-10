import { Router } from "express";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import { requireAuth, requireRole, requireVerifiedEmail } from "../auth/middleware";
import type { AuthContext } from "../auth/middleware";
import { assertInterestNameAvailable, rethrowInterestCreateError } from "../catalog/interest-duplicates";

export const adminInterestsRouter = Router();

adminInterestsRouter.post(
  "/",
  requireAuth,
  requireRole("administrator"),
  requireVerifiedEmail,
  async (request, response) => {
    const body: unknown = request.body;
    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).some((key) => key !== "name" && key !== "category")
    ) {
      throw new AppError(400, "VALIDATION_ERROR", "Only name and category are allowed");
    }
    const fields = body as Record<string, unknown>;
    const name = typeof fields.name === "string" ? fields.name.trim() : "";
    if (name.length < 2 || name.length > 100) {
      throw new AppError(400, "VALIDATION_ERROR", "Interest name must be 2–100 characters");
    }
    if (fields.category !== undefined && typeof fields.category !== "string") {
      throw new AppError(400, "VALIDATION_ERROR", "Category must be a string");
    }
    const category = typeof fields.category === "string" ? fields.category.trim() : "";
    if (category.length > 100) {
      throw new AppError(400, "VALIDATION_ERROR", "Category cannot exceed 100 characters");
    }

    await assertInterestNameAvailable(name);
    const auth = request.auth as AuthContext;
    const interest = await prisma.interest.create({
      data: {
        interestName: name,
        interestCategory: category || null,
        isCustom: false,
        createdByAdminId: auth.user.userId,
      },
      select: { interestId: true, interestName: true, interestCategory: true },
    }).catch(rethrowInterestCreateError);

    response.status(201).json({
      id: String(interest.interestId),
      name: interest.interestName,
      category: interest.interestCategory,
      isCustom: false,
      canDelete: false,
    });
  },
);
