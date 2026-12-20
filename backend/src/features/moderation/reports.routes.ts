import { Router, type RequestHandler } from "express";
import type { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireModerationActor, requireRole, requireVerifiedEmail } from "../auth/middleware";
import { getOutingDetails } from "../outings/outings.service";
import {
  MODERATION_PAGE_SIZE,
  moderationChoice,
  moderationDate,
  moderationPage,
  moderationSearch,
  rejectUnknownQuery,
} from "./content-validation";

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
} satisfies Prisma.ReportWhereInput;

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
    status: report.decidedAt === null ? "open" : "resolved",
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
    rejectUnknownQuery(request.query, [
      "status",
      "page",
      "targetType",
      "severity",
      "from",
      "to",
      "search",
    ]);
    const status = moderationChoice(
      request.query.status,
      "status",
      ["pending", "decided", "all"] as const,
      "pending",
    );
    const targetType = moderationChoice(
      request.query.targetType,
      "targetType",
      ["user", "outing", "announcement", "all"] as const,
      "all",
    );
    const severity = moderationChoice(
      request.query.severity,
      "severity",
      ["low", "medium", "high", "all"] as const,
      "all",
    );
    const from = moderationDate(request.query.from, "from");
    const to = moderationDate(request.query.to, "to");
    if (from && to && from > to) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "from cannot be later than to",
      );
    }
    const search = moderationSearch(request.query.search);
    const page = moderationPage(request.query.page);
    const where = {
      ...(status === "all"
        ? {}
        : { decidedAt: status === "pending" ? null : { not: null } }),
      ...(targetType === "user"
        ? { targetUserId: { not: null } }
        : targetType === "outing"
          ? { targetOutingId: { not: null } }
          : targetType === "announcement"
            ? { targetAnnouncementId: { not: null } }
            : {}),
      ...(severity === "all" ? {} : { severity }),
      ...(from || to
        ? {
            submittedAt: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
      ...(search
        ? {
            AND: [
              {
                OR: [
                  {
                    submittedBy: {
                      user: {
                        OR: [
                          {
                            fullName: {
                              contains: search,
                              mode: "insensitive" as const,
                            },
                          },
                          {
                            email: {
                              contains: search,
                              mode: "insensitive" as const,
                            },
                          },
                        ],
                      },
                    },
                  },
                  {
                    targetUser: {
                      OR: [
                        {
                          fullName: {
                            contains: search,
                            mode: "insensitive" as const,
                          },
                        },
                        {
                          email: {
                            contains: search,
                            mode: "insensitive" as const,
                          },
                        },
                      ],
                    },
                  },
                  {
                    targetOuting: {
                      OR: [
                        {
                          title: {
                            contains: search,
                            mode: "insensitive" as const,
                          },
                        },
                        {
                          host: {
                            user: {
                              fullName: {
                                contains: search,
                                mode: "insensitive" as const,
                              },
                            },
                          },
                        },
                      ],
                    },
                  },
                  {
                    targetAnnouncement: {
                      OR: [
                        {
                          title: {
                            contains: search,
                            mode: "insensitive" as const,
                          },
                        },
                        {
                          organization: {
                            organizationName: {
                              contains: search,
                              mode: "insensitive" as const,
                            },
                          },
                        },
                      ],
                    },
                  },
                ],
              },
            ],
          }
        : {}),
      ...(request.auth?.user.role === "administrator"
        ? {}
        : moderatorVisibleReports),
    } satisfies Prisma.ReportWhereInput;
    const [reports, total] = await prisma.$transaction([
      prisma.report.findMany({
        where,
        orderBy: [{ submittedAt: "desc" }, { reportId: "desc" }],
        skip: (page - 1) * MODERATION_PAGE_SIZE,
        take: MODERATION_PAGE_SIZE,
        include: {
          submittedBy: {
            select: {
              user: {
                select: { userId: true, fullName: true, email: true },
              },
            },
          },
          targetUser: { select: { userId: true, fullName: true } },
          targetOuting: { select: { outingId: true, title: true } },
          targetAnnouncement: {
            select: { announcementId: true, title: true },
          },
        },
      }),
      prisma.report.count({ where }),
    ]);
    response.status(200).json({
      reports: reports.map((report) => ({
        ...reportDto(report),
        reporter: {
          id: String(report.submittedBy.user.userId),
          fullName: report.submittedBy.user.fullName,
          email: report.submittedBy.user.email,
        },
        target: report.targetUser
          ? {
              id: String(report.targetUser.userId),
              label: report.targetUser.fullName,
            }
          : report.targetOuting
            ? {
                id: String(report.targetOuting.outingId),
                label: report.targetOuting.title,
              }
            : {
                id: String(report.targetAnnouncement?.announcementId),
                label: report.targetAnnouncement?.title ?? "Unavailable announcement",
              },
      })),
      page,
      total,
      hasMore: page * MODERATION_PAGE_SIZE < total,
    });
  },
);

reportModerationRouter.get(
  "/:reportId",
  requireAuth,
  requireReportReader,
  requireVerifiedEmail,
  async (request, response) => {
    const reportId = reportIdFrom(request.params.reportId);
    const report = await prisma.report.findFirst({
      where: {
        reportId,
        ...(request.auth?.user.role === "administrator"
          ? {}
          : moderatorVisibleReports),
      },
      include: {
        submittedBy: {
          select: {
            user: {
              select: { userId: true, fullName: true, email: true },
            },
          },
        },
        targetUser: {
          select: {
            userId: true,
            fullName: true,
            email: true,
            role: true,
            accountState: true,
          },
        },
        targetOuting: {
          select: {
            outingId: true,
            title: true,
            description: true,
            status: true,
            startAt: true,
            endAt: true,
            capacity: true,
            removedAt: true,
            host: {
              select: {
                user: { select: { userId: true, fullName: true } },
              },
            },
            venue: { select: { venueId: true, venueName: true } },
            interest: { select: { interestId: true, interestName: true } },
          },
        },
        targetAnnouncement: {
          select: {
            announcementId: true,
            title: true,
            description: true,
            category: true,
            lifecycleState: true,
            publishStartAt: true,
            publishEndAt: true,
            deletedAt: true,
            organization: {
              select: { organizationId: true, organizationName: true },
            },
            createdByOrganizer: {
              select: {
                user: {
                  select: { userId: true, fullName: true, email: true },
                },
              },
            },
          },
        },
        decidedBy: {
          select: { userId: true, fullName: true },
        },
        sanctions: {
          orderBy: { issuedAt: "desc" },
          select: {
            sanctionId: true,
            sanctionType: true,
            reason: true,
            issuedAt: true,
            expiresAt: true,
            revokedAt: true,
          },
        },
      },
    });
    if (!report) {
      throw new AppError(404, "REPORT_NOT_FOUND", "Report not found");
    }

    const target = report.targetUser
      ? {
          id: String(report.targetUser.userId),
          title: report.targetUser.fullName,
          type: "user" as const,
          user: {
            id: String(report.targetUser.userId),
            fullName: report.targetUser.fullName,
            email: report.targetUser.email,
            role: report.targetUser.role,
            accountState: report.targetUser.accountState,
          },
        }
      : report.targetOuting
        ? {
            id: String(report.targetOuting.outingId),
            title: report.targetOuting.title,
            type: "outing" as const,
            description: report.targetOuting.description,
            status: report.targetOuting.status,
            startAt: report.targetOuting.startAt,
            endAt: report.targetOuting.endAt,
            capacity: report.targetOuting.capacity,
            removed: report.targetOuting.removedAt !== null,
            host: {
              id: String(report.targetOuting.host.user.userId),
              fullName: report.targetOuting.host.user.fullName,
            },
            venue: {
              id: String(report.targetOuting.venue.venueId),
              name: report.targetOuting.venue.venueName,
            },
            interest: {
              id: String(report.targetOuting.interest.interestId),
              name: report.targetOuting.interest.interestName,
            },
          }
        : {
            id: String(report.targetAnnouncement?.announcementId),
            title:
              report.targetAnnouncement?.title ?? "Unavailable announcement",
            type: "announcement" as const,
            description: report.targetAnnouncement?.description ?? null,
            category: report.targetAnnouncement?.category ?? null,
            lifecycleState:
              report.targetAnnouncement?.lifecycleState ?? null,
            publishStartAt:
              report.targetAnnouncement?.publishStartAt ?? null,
            publishEndAt: report.targetAnnouncement?.publishEndAt ?? null,
            removed: report.targetAnnouncement?.deletedAt !== null,
            organization: report.targetAnnouncement
              ? {
                  id: String(
                    report.targetAnnouncement.organization.organizationId,
                  ),
                  name: report.targetAnnouncement.organization.organizationName,
                }
              : null,
            organizer: report.targetAnnouncement
              ? {
                  id: String(
                    report.targetAnnouncement.createdByOrganizer.user.userId,
                  ),
                  fullName:
                    report.targetAnnouncement.createdByOrganizer.user.fullName,
                  email:
                    report.targetAnnouncement.createdByOrganizer.user.email,
                }
              : null,
          };

    response.status(200).json({
      report: {
        ...reportDto(report),
        reporter: {
          id: String(report.submittedBy.user.userId),
          fullName: report.submittedBy.user.fullName,
          email: report.submittedBy.user.email,
        },
        target,
        decidedBy: report.decidedBy
          ? {
              id: String(report.decidedBy.userId),
              fullName: report.decidedBy.fullName,
            }
          : null,
        sanctions: report.sanctions.map((sanction) => ({
          id: String(sanction.sanctionId),
          type: sanction.sanctionType,
          reason: sanction.reason,
          issuedAt: sanction.issuedAt,
          expiresAt: sanction.expiresAt,
          revokedAt: sanction.revokedAt,
        })),
      },
    });
  },
);

reportModerationRouter.patch(
  "/:reportId/decision",
  requireAuth,
  requireModerationActor,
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
      const canModerate =
        actor.role === "administrator" ||
        (actor.role === "moderator" && actor.moderator?.approvalStatus === "approved");
      if (!canModerate || actor.accountState !== "active" || actor.deletedAt ||
        !actor.emailVerifiedAt) {
        throw new AppError(403, "ROLE_FORBIDDEN", "Approved active moderator or administrator required");
      }
      const available = await tx.report.findFirst({
        where: {
          reportId,
          ...(actor.role === "administrator" ? {} : moderatorVisibleReports),
        },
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
  requireModerationActor,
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
      const canModerate =
        actor.role === "administrator" ||
        (actor.role === "moderator" && actor.moderator?.approvalStatus === "approved");
      if (!canModerate || actor.accountState !== "active" ||
        actor.deletedAt || !actor.emailVerifiedAt) {
        throw new AppError(403, "ROLE_FORBIDDEN", "Approved active moderator or administrator required");
      }
      const report = await tx.report.findFirst({
        where: {
          reportId,
          ...(actor.role === "administrator" ? {} : moderatorVisibleReports),
        },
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

reportModerationRouter.patch(
  "/:reportId/remove-outing",
  requireAuth,
  requireModerationActor,
  requireVerifiedEmail,
  async (request, response) => {
    const reportId = reportIdFrom(request.params.reportId);
    const body: unknown = request.body;
    if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some((key) => key !== "reason") ||
      typeof (body as Record<string, unknown>).reason !== "string" ||
      !(body as { reason: string }).reason.trim() ||
      (body as { reason: string }).reason.trim().length > 2000) {
      throw new AppError(400, "VALIDATION_ERROR", "Removal reason is required and must be at most 2000 characters");
    }
    const reason = (body as { reason: string }).reason.trim();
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
      const canModerate = actor.role === "administrator" ||
        (actor.role === "moderator" && actor.moderator?.approvalStatus === "approved");
      if (!canModerate || actor.accountState !== "active" || actor.deletedAt || !actor.emailVerifiedAt) {
        throw new AppError(403, "ROLE_FORBIDDEN", "Approved active moderator or administrator required");
      }
      const report = await tx.report.findFirst({
        where: { reportId, ...(actor.role === "administrator" ? {} : moderatorVisibleReports) },
        select: { targetOutingId: true, decisionType: true },
      });
      if (!report) throw new AppError(404, "REPORT_NOT_FOUND", "Report not found");
      if (report.targetOutingId === null) {
        throw new AppError(409, "REPORT_TARGET_MISMATCH", "Report is not about an outing");
      }
      if (report.decisionType !== "resolved") {
        throw new AppError(409, "REPORT_NOT_RESOLVED", "Resolve the report before removing content");
      }
      // Keep the outing and its participation/review history for audit while
      // hiding it through the existing removedAt checks on public reads.
      const removed = await tx.outing.updateMany({
        where: { outingId: report.targetOutingId, removedAt: null },
        data: { removedAt: new Date(), removedByUserId: actorId, removalReason: reason },
      });
      if (removed.count !== 1) {
        throw new AppError(409, "OUTING_ALREADY_REMOVED", "Outing is already removed");
      }
    });
    response.status(204).send();
  },
);
