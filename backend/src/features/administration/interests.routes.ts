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

adminInterestsRouter.delete(
  "/:id",
  requireAuth,
  requireRole("administrator"),
  requireVerifiedEmail,
  async (request, response) => {
    const id = request.params.id;
    if (typeof id !== "string" || !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
      throw new AppError(400, "VALIDATION_ERROR", "Interest ID must be a positive integer");
    }
    const interestId = Number(id);
    // Limit admin deletion to official interests: students still own their
    // custom-interest deletion flow. An atomic condition protects existing use.
    const deleted = await prisma.interest.deleteMany({
      where: {
        interestId, isCustom: false,
        studentSelections: { none: {} }, outings: { none: {} },
      },
    }).catch((error: unknown) => {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "P2003") {
        throw new AppError(409, "INTEREST_IN_USE", "Interest is in use");
      }
      throw error;
    });
    if (deleted.count === 0) {
      const interest = await prisma.interest.findUnique({
        where: { interestId }, select: { isCustom: true },
      });
      if (!interest) throw new AppError(404, "INTEREST_NOT_FOUND", "Interest not found");
      if (interest.isCustom) {
        throw new AppError(403, "INTEREST_DELETE_FORBIDDEN", "Student-created interests are managed by their creator");
      }
      throw new AppError(409, "INTEREST_IN_USE", "Interest is in use");
    }
    response.status(204).send();
  },
);
