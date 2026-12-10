import { Router } from "express";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireRole, requireVerifiedEmail } from "../auth/middleware";
import { getOutingDetails } from "../outings/outings.service";

export const reportsRouter = Router();

reportsRouter.post(
  "/",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const body: unknown = request.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new AppError(400, "VALIDATION_ERROR", "Report must be a JSON object");
    }
    const fields = body as Record<string, unknown>;
    if (
      Object.keys(fields).some((key) => !["targetType", "targetId", "severity", "reason"].includes(key)) ||
      !["user", "outing", "announcement"].includes(String(fields.targetType)) ||
      typeof fields.targetId !== "number" ||
      !Number.isSafeInteger(fields.targetId) ||
      fields.targetId <= 0 ||
      !["low", "medium", "high"].includes(String(fields.severity)) ||
      typeof fields.reason !== "string" ||
      fields.reason.trim().length < 10 ||
      fields.reason.trim().length > 2000
    ) {
      throw new AppError(400, "VALIDATION_ERROR", "Provide one target, severity and a reason (10–2000 characters)");
    }

    const targetId = fields.targetId as number;
    const targetType = fields.targetType as "user" | "outing" | "announcement";
    if (targetType === "user") {
      if (targetId === auth.user.userId) {
        throw new AppError(400, "SELF_REPORT_FORBIDDEN", "You cannot report yourself");
      }
      const target = await prisma.user.findFirst({
        where: { userId: targetId, deletedAt: null },
        select: { userId: true },
      });
      if (!target) throw new AppError(404, "TARGET_NOT_FOUND", "Report target is unavailable");
    } else if (targetType === "outing") {
      try {
        // Reuse the actual student outing visibility rules (blocks, audience,
        // deleted host) so an ID cannot report an otherwise hidden outing.
        await getOutingDetails(auth, targetId);
      } catch (error) {
        if (error instanceof AppError && [403, 404].includes(error.status)) {
          throw new AppError(404, "TARGET_NOT_FOUND", "Report target is unavailable");
        }
        throw error;
      }
    } else {
      const now = new Date();
      const target = await prisma.announcement.findFirst({
        where: {
          announcementId: targetId,
          lifecycleState: "published",
          deletedAt: null,
          createdByOrganizer: { user: { deletedAt: null } },
          publishStartAt: { lte: now },
          publishEndAt: { gt: now },
        },
        select: { announcementId: true },
      });
      if (!target) throw new AppError(404, "TARGET_NOT_FOUND", "Report target is unavailable");
    }

    const report = await prisma.report.create({
      data: {
        submittedByStudentId: auth.user.userId,
        targetUserId: targetType === "user" ? targetId : null,
        targetOutingId: targetType === "outing" ? targetId : null,
        targetAnnouncementId: targetType === "announcement" ? targetId : null,
        severity: fields.severity as string,
        reason: fields.reason.trim(),
      },
      select: { reportId: true, submittedAt: true },
    });

    response.status(201).json({
      id: String(report.reportId),
      targetType,
      targetId: String(targetId),
      severity: fields.severity,
      reason: fields.reason.trim(),
      submittedAt: report.submittedAt,
    });
  },
);
