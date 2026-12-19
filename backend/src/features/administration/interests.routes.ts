import { INTEREST_ICONS } from "../catalog/interest-icons";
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
      Object.keys(body).some((key) => key !== "name" && key !== "category" && key !== "icon")
    ) {
      throw new AppError(400, "VALIDATION_ERROR", "Only name, category and icon are allowed");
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

    if (fields.icon !== undefined && (typeof fields.icon !== "string" || !(INTEREST_ICONS as readonly string[]).includes(fields.icon))) {
      throw new AppError(400, "VALIDATION_ERROR", "Choose an icon from the supported interest icons");
    }
    await assertInterestNameAvailable(name);
    const auth = request.auth as AuthContext;
    const interest = await prisma.interest.create({
      data: {
        interestName: name,
        interestCategory: category || null,
        icon: typeof fields.icon === "string" ? fields.icon : null,
        isCustom: false,
        createdByAdminId: auth.user.userId,
      },
      select: { icon: true, interestId: true, interestName: true, interestCategory: true, isActive: true },
    }).catch(rethrowInterestCreateError);

    response.status(201).json({
      id: String(interest.interestId),
      name: interest.interestName,
      category: interest.interestCategory,
      icon: interest.icon,
      isCustom: false,
      canDelete: false,
      isActive: interest.isActive,
    });
  },
);

adminInterestsRouter.patch(
  "/:id/availability",
  requireAuth,
  requireRole("administrator"),
  requireVerifiedEmail,
  async (request, response) => {
    const id = request.params.id;
    if (typeof id !== "string" || !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
      throw new AppError(400, "VALIDATION_ERROR", "Interest ID must be a positive integer");
    }
    const interestId = Number(id);
    const body = request.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).length !== 1 || typeof body.isActive !== "boolean") {
      throw new AppError(400, "VALIDATION_ERROR", "Provide only isActive as a boolean");
    }
    const updated = await prisma.interest.update({
      where: { interestId },
      data: { isActive: body.isActive },
    }).catch((error: unknown) => {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
        throw new AppError(404, "INTEREST_NOT_FOUND", "Interest not found");
      }
      throw error;
    });
    response.json({ id: String(updated.interestId), name: updated.interestName,
      category: updated.interestCategory, icon: updated.icon, isCustom: updated.isCustom,
      isActive: updated.isActive, canDelete: false });
  },
);

function adminInterestIdFrom(raw: unknown): number {
  if (typeof raw !== "string" || !/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(Number(raw))) {
    throw new AppError(400, "VALIDATION_ERROR", "Interest ID must be a positive integer");
  }
  return Number(raw);
}

function adminInterestView(interest: {
  interestId: number;
  interestName: string;
  interestCategory: string | null;
  icon: string | null;
  isCustom: boolean;
  isActive: boolean;
}) {
  return {
    id: String(interest.interestId),
    name: interest.interestName,
    category: interest.interestCategory,
    icon: interest.icon,
    isCustom: interest.isCustom,
    canDelete: false,
    isActive: interest.isActive,
  };
}

adminInterestsRouter.patch(
  "/:id",
  requireAuth,
  requireRole("administrator"),
  requireVerifiedEmail,
  async (request, response) => {
    const interestId = adminInterestIdFrom(request.params.id);
    const body: unknown = request.body;
    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).length === 0 ||
      Object.keys(body).some((key) => key !== "name" && key !== "category" && key !== "icon")
    ) {
      throw new AppError(400, "VALIDATION_ERROR", "Only name, category and icon are allowed");
    }
    const fields = body as Record<string, unknown>;
    const existing = await prisma.interest.findUnique({
      where: { interestId },
      select: { interestId: true },
    });
    if (!existing) {
      throw new AppError(404, "INTEREST_NOT_FOUND", "Interest not found");
    }

    const data: {
      interestName?: string;
      interestCategory?: string | null;
      icon?: string | null;
    } = {};

    if (fields.name !== undefined) {
      const name = typeof fields.name === "string" ? fields.name.trim() : "";
      if (name.length < 2 || name.length > 100) {
        throw new AppError(400, "VALIDATION_ERROR", "Interest name must be 2–100 characters");
      }
      await assertInterestNameAvailable(name, interestId);
      data.interestName = name;
    }
    if (fields.category !== undefined) {
      if (fields.category !== null && typeof fields.category !== "string") {
        throw new AppError(400, "VALIDATION_ERROR", "Category must be a string");
      }
      const category = typeof fields.category === "string" ? fields.category.trim() : "";
      if (category.length > 100) {
        throw new AppError(400, "VALIDATION_ERROR", "Category cannot exceed 100 characters");
      }
      data.interestCategory = category || null;
    }
    if (fields.icon !== undefined) {
      if (fields.icon === null || fields.icon === "") {
        data.icon = null;
      } else if (
        typeof fields.icon !== "string" ||
        !(INTEREST_ICONS as readonly string[]).includes(fields.icon)
      ) {
        throw new AppError(400, "VALIDATION_ERROR", "Choose an icon from the supported interest icons");
      } else {
        data.icon = fields.icon;
      }
    }

    const updated = await prisma.interest.update({
      where: { interestId },
      data,
      select: {
        interestId: true, interestName: true, interestCategory: true,
        icon: true, isCustom: true, isActive: true,
      },
    }).catch((error: unknown) => {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
        throw new AppError(404, "INTEREST_NOT_FOUND", "Interest not found");
      }
      if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
        rethrowInterestCreateError(error);
      }
      throw error;
    });
    response.json(adminInterestView(updated));
  },
);

adminInterestsRouter.delete(
  "/:id",
  requireAuth,
  requireRole("administrator"),
  requireVerifiedEmail,
  async (request, response) => {
    const interestId = adminInterestIdFrom(request.params.id);
    const interest = await prisma.interest.findUnique({
      where: { interestId },
      select: {
        interestId: true,
        _count: { select: { studentSelections: true, outings: true } },
      },
    });
    if (!interest) {
      throw new AppError(404, "INTEREST_NOT_FOUND", "Interest not found");
    }
    if (interest._count.studentSelections > 0 || interest._count.outings > 0) {
      throw new AppError(
        409,
        "INTEREST_IN_USE",
        "This interest is used by students or outings; deactivate it instead",
      );
    }
    await prisma.interest.delete({ where: { interestId } }).catch((error: unknown) => {
      if (typeof error === "object" && error !== null && "code" in error) {
        if (error.code === "P2025") throw new AppError(404, "INTEREST_NOT_FOUND", "Interest not found");
        if (error.code === "P2003") {
          throw new AppError(
            409,
            "INTEREST_IN_USE",
            "This interest is used by students or outings; deactivate it instead",
          );
        }
      }
      throw error;
    });
    response.status(204).send();
  },
);
