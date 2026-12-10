import { Router, type RequestHandler } from "express";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireApprovedModerator, requireRole, requireVerifiedEmail } from "../auth/middleware";
import { getOutingDetails } from "../outings/outings.service";

export const reportsRouter = Router();
export const reportModerationRouter = Router();

function reportIdFrom(raw: unknown): number {
  if (typeof raw !== "string" || !/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(Number(raw))) {
    throw new AppError(400, "VALIDATION_ERROR", "reportId must be a positive integer");
  }
  return Number(raw);
}

const requireReportReader: RequestHandler = (request, _response, next) => {
  const user = request.auth?.user;
  if (user?.role === "administrator" || (user?.role === "moderator" && user.moderator?.approvalStatus === "approved")) {
    next();
    return;
  }
  next(new AppError(403, "ROLE_FORBIDDEN", "Approved moderator or administrator required"));
};

// Moderators should not see reports about deleted people or their hidden
// primary posts. Administrators still have the full audit trail.
const moderatorVisibleReports = {
  submittedBy: { user: { deletedAt: null } },
  OR: [
    { targetUser: { deletedAt: null } },
    { targetOuting: { host: { user: { deletedAt: null } } } },
    { targetAnnouncement: { createdByOrganizer: { user: { deletedAt: null } } } },
  ],
};

function reportDto(report: {
  reportId: number; submittedByStudentId: number; targetUserId: number | null;
  targetOutingId: number | null; targetAnnouncementId: number | null;
  severity: string; reason: string; submittedAt: Date;
  decisionType: string | null; decisionReason: string | null;
  decidedByModeratorId: number | null; decidedAt: Date | null;
}) {
  const targetType = report.targetUserId !== null ? "user" : report.targetOutingId !== null ? "outing" : "announcement";
  return {
    id: String(report.reportId),
    submittedByStudentId: String(report.submittedByStudentId),
    targetType,
    targetId: String(report.targetUserId ?? report.targetOutingId ?? report.targetAnnouncementId),
    severity: report.severity,
    reason: report.reason,
    submittedAt: report.submittedAt,
    decisionType: report.decisionType,
    decisionReason: report.decisionReason,
    decidedByModeratorId: report.decidedByModeratorId === null ? null : String(report.decidedByModeratorId),
    decidedAt: report.decidedAt,
  };
}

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

    const targetUserId = targetType === "user" ? targetId : null;
    const targetOutingId = targetType === "outing" ? targetId : null;
    const targetAnnouncementId = targetType === "announcement" ? targetId : null;
    // F14: this real app write calls a PostgreSQL procedure instead of merely
    // declaring one for the coursework. Bound parameters cannot inject SQL.
    const [report] = await prisma.$queryRaw<{ p_report_id: number; p_submitted_at: Date }[]>`
      CALL "irl_submit_report"(
        ${auth.user.userId}::integer,
        ${targetUserId}::integer,
        ${targetOutingId}::integer,
        ${targetAnnouncementId}::integer,
        ${fields.severity as string}::text,
        ${fields.reason.trim()}::text,
        NULL::integer,
        NULL::timestamptz
      )
    `;

    response.status(201).json({
      id: String(report.p_report_id),
      targetType,
      targetId: String(targetId),
      severity: fields.severity,
      reason: fields.reason.trim(),
      submittedAt: report.p_submitted_at,
    });
  },
);

reportModerationRouter.get(
  "/",
  requireAuth,
  requireReportReader,
  requireVerifiedEmail,
  async (request, response) => {
    const status = request.query.status ?? "pending";
    const page = request.query.page ?? "1";
    if (!["pending", "decided", "all"].includes(String(status)) ||
      typeof page !== "string" || !/^[1-9]\d*$/.test(page) ||
      !Number.isSafeInteger(Number(page)) || Number(page) > 100_000) {
      throw new AppError(400, "VALIDATION_ERROR", "Invalid report status or page");
    }
    const where = {
      ...(status === "all" ? {} : { decidedAt: status === "pending" ? null : { not: null } }),
      ...(request.auth?.user.role === "administrator" ? {} : moderatorVisibleReports),
    };
    const [reports, total] = await prisma.$transaction([
      prisma.report.findMany({
        where,
        orderBy: [{ submittedAt: "desc" }, { reportId: "desc" }],
        skip: (Number(page) - 1) * 20, take: 20,
      }),
      prisma.report.count({ where }),
    ]);
    response.status(200).json({
      reports: reports.map(reportDto), page: Number(page), total,
      hasMore: Number(page) * 20 < total,
    });
  },
);

reportModerationRouter.patch(
  "/:reportId/decision",
  requireAuth,
  requireRole("moderator"),
  requireApprovedModerator,
  requireVerifiedEmail,
  async (request, response) => {
    const reportId = reportIdFrom(request.params.reportId);
    const body: unknown = request.body;
    if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some((key) => !["decisionType", "reason"].includes(key))) {
      throw new AppError(400, "VALIDATION_ERROR", "Only decisionType and reason are allowed");
    }
    const fields = body as Record<string, unknown>;
    if (!["dismissed", "resolved"].includes(String(fields.decisionType)) ||
      (fields.reason !== undefined && typeof fields.reason !== "string") ||
      (typeof fields.reason === "string" && fields.reason.trim().length > 1000)) {
      throw new AppError(400, "VALIDATION_ERROR", "Decision must be dismissed or resolved; reason is at most 1000 characters");
    }
    const moderatorId = (request.auth as AuthContext).user.userId;
    const result = await prisma.$transaction(async (tx) => {
      // Lock the actor so an account deletion cannot invalidate moderator
      // approval between the route guard and the recorded decision.
      await tx.$queryRaw`SELECT "userId" FROM "User" WHERE "userId" = ${moderatorId} FOR UPDATE`;
      const actor = await tx.user.findUniqueOrThrow({
        where: { userId: moderatorId },
        select: {
          role: true, accountState: true, deletedAt: true, emailVerifiedAt: true,
          moderator: { select: { approvalStatus: true } },
        },
      });
      if (actor.role !== "moderator" || actor.accountState !== "active" || actor.deletedAt ||
        !actor.emailVerifiedAt || actor.moderator?.approvalStatus !== "approved") {
        throw new AppError(403, "ROLE_FORBIDDEN", "Approved active moderator required");
      }
      const available = await tx.report.findFirst({
        where: { reportId, ...moderatorVisibleReports },
        select: { reportId: true, decidedAt: true },
      });
      if (!available) throw new AppError(404, "REPORT_NOT_FOUND", "Report not found");
      if (available.decidedAt) throw new AppError(409, "REPORT_ALREADY_DECIDED", "Report already decided");
      const updated = await tx.report.updateMany({
        where: { reportId, decidedAt: null, decisionType: null },
        data: {
          decisionType: fields.decisionType as string,
          decisionReason: typeof fields.reason === "string" ? fields.reason.trim() || null : null,
          decidedAt: new Date(),
          decidedByModeratorId: moderatorId,
        },
      });
      if (updated.count !== 1) throw new AppError(409, "REPORT_ALREADY_DECIDED", "Report already decided");
      return tx.report.findUniqueOrThrow({ where: { reportId } });
    });
    response.status(200).json({ report: reportDto(result) });
  },
);

reportModerationRouter.patch(
  "/:reportId/remove-announcement",
  requireAuth,
  requireRole("moderator"),
  requireApprovedModerator,
  requireVerifiedEmail,
  async (request, response) => {
    const reportId = reportIdFrom(request.params.reportId);
    const actorId = (request.auth as AuthContext).user.userId;
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "userId" FROM "User" WHERE "userId" = ${actorId} FOR UPDATE`;
      const actor = await tx.user.findUniqueOrThrow({
        where: { userId: actorId },
        select: {
          role: true, accountState: true, deletedAt: true, emailVerifiedAt: true,
          moderator: { select: { approvalStatus: true } },
        },
      });
      if (actor.role !== "moderator" || actor.accountState !== "active" ||
        actor.deletedAt || !actor.emailVerifiedAt ||
        actor.moderator?.approvalStatus !== "approved") {
        throw new AppError(403, "ROLE_FORBIDDEN", "Approved active moderator required");
      }
      const report = await tx.report.findFirst({
        where: { reportId, ...moderatorVisibleReports },
        select: { targetAnnouncementId: true, decisionType: true },
      });
      if (!report) throw new AppError(404, "REPORT_NOT_FOUND", "Report not found");
      if (report.targetAnnouncementId === null) {
        throw new AppError(409, "REPORT_TARGET_MISMATCH", "Report is not about an announcement");
      }
      if (report.decisionType !== "resolved") {
        throw new AppError(409, "REPORT_NOT_RESOLVED", "Resolve the report before removing content");
      }
      // Announcement deletedAt is already honored by student browse, detail
      // and saved reads. Keep the row, saved links and report for audit.
      const removed = await tx.announcement.updateMany({
        where: { announcementId: report.targetAnnouncementId, deletedAt: null },
        data: { deletedAt: new Date(), deletedByUserId: actorId },
      });
      if (removed.count !== 1) {
        throw new AppError(409, "ANNOUNCEMENT_ALREADY_REMOVED", "Announcement is already removed");
      }
    });
    response.status(204).send();
  },
);
