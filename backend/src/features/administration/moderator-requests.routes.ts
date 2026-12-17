import { Router } from "express";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireRole } from "../auth/middleware";
import { optionalString } from "../auth/validation";

export const administrationRouter = Router();

const STATUSES = new Set(["pending", "approved", "rejected", "all"]);

administrationRouter.get(
  "/moderator-requests",
  requireAuth,
  requireRole("administrator"),
  async (request, response) => {
    const statusRaw = typeof request.query.status === "string" ? request.query.status : "pending";
    if (!STATUSES.has(statusRaw)) {
      throw new AppError(400, "VALIDATION_ERROR", "status must be pending, approved, rejected or all");
    }

    const moderators = await prisma.moderator.findMany({
      where: {
        ...(statusRaw === "all" ? {} : { approvalStatus: statusRaw }),
        // Staff promotions preserve subtype history; list only current moderators.
        user: { role: "moderator", emailVerifiedAt: { not: null }, deletedAt: null },
      },
      orderBy: { requestedAt: "asc" },
      include: {
        user: {
          select: {
            userId: true,
            fullName: true,
            profilePhotoUrl: true,
            email: true,
            accountState: true,
            emailVerifiedAt: true,
            createdAt: true,
          },
        },
      },
    });

    response.status(200).json({
      requests: moderators.map((moderator) => ({
        userId: String(moderator.userId),
        fullName: moderator.user.fullName,
        ...(moderator.user.profilePhotoUrl
          ? { profilePhotoUrl: moderator.user.profilePhotoUrl }
          : {}),
        email: moderator.user.email,
        accountState: moderator.user.accountState,
        status: moderator.approvalStatus,
        requestedAt: moderator.requestedAt,
        decidedAt: moderator.decidedAt,
        decisionReason: moderator.decisionReason,
      })),
    });
  },
);

administrationRouter.post(
  "/moderator-requests/:userId/decision",
  requireAuth,
  requireRole("administrator"),
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const userId = Number(request.params.userId);
    if (!Number.isInteger(userId) || userId < 1) {
      throw new AppError(400, "VALIDATION_ERROR", "userId must be a positive integer");
    }

    const data = (request.body as Record<string, unknown> | undefined) ?? {};
    const decision = data.decision;
    if (decision !== "approved" && decision !== "rejected") {
      throw new AppError(400, "VALIDATION_ERROR", "decision must be approved or rejected");
    }

    // Approval has no reason field; rejection may record an optional explanation.
    const reason = decision === "rejected"
      ? optionalString(data.reason, "reason", 1000)
      : null;

    const applicant = await prisma.moderator.findUnique({
      where: { userId },
      include: { user: { select: { emailVerifiedAt: true, deletedAt: true } } },
    });

    if (!applicant) {
      throw new AppError(404, "NOT_FOUND", "Moderator request not found");
    }
    if (!applicant.user.emailVerifiedAt) {
      throw new AppError(409, "EMAIL_UNVERIFIED", "The applicant has not verified their email");
    }
    if (applicant.user.deletedAt) {
      throw new AppError(409, "ACCOUNT_DELETED", "Deleted accounts cannot be approved");
    }

    const now = new Date();
    const updated = await prisma.moderator.updateMany({
      where: { userId, approvalStatus: "pending", user: { deletedAt: null } },
      data: {
        approvalStatus: decision,
        decidedAt: now,
        decidedByAdminId: auth.user.userId,
        decisionReason: reason,
      },
    });

    if (updated.count !== 1) {
      throw new AppError(409, "ALREADY_DECIDED", "This request has already been decided");
    }

    response.status(200).json({
      request: {
        userId: String(userId),
        status: decision,
        decidedAt: now,
        decisionReason: reason,
      },
    });
  },
);
