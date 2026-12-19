import { Router } from "express";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import { requireAuth, requireRole } from "../auth/middleware";

export const adminReportingRouter = Router();
adminReportingRouter.use(requireAuth, requireRole("administrator"));

function queryChoice(value: unknown, name: string, allowed: readonly string[], fallback: string): string {
  const input = value ?? fallback;
  if (typeof input !== "string" || !allowed.includes(input)) {
    throw new AppError(400, "VALIDATION_ERROR", `Invalid ${name}`);
  }
  return input;
}

adminReportingRouter.get("/statistics", async (_request, response) => {
  const [
    verifiedStudents, rating, unresolvedReports, verifiedOrganizers,
    publishedAnnouncements, reviewsWritten, questCompletions, badgesAwarded,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "student", emailVerifiedAt: { not: null }, deletedAt: null } }),
    prisma.review.aggregate({ _avg: { rating: true } }),
    prisma.report.count({ where: { decidedAt: null } }),
    prisma.user.count({ where: { role: "organizer", emailVerifiedAt: { not: null }, deletedAt: null } }),
    prisma.announcement.count({ where: {
      lifecycleState: "published", publishStartAt: { lte: new Date() },
      publishEndAt: { gt: new Date() }, deletedAt: null,
      createdByOrganizer: { user: { deletedAt: null } },
    } }),
    prisma.review.count(),
    prisma.questCompletion.count(),
    prisma.questCompletion.findMany({
      where: { quest: { badgeId: { not: null } } },
      distinct: ["studentId", "questId"],
      select: { studentId: true, quest: { select: { badgeId: true } } },
    }),
  ]);
  // Count distinct student/badge pairs rather than counting repeat quests
  // which happen to award the same badge.
  const uniqueBadges = new Set(
    badgesAwarded.map((entry) => `${entry.studentId}:${entry.quest.badgeId}`),
  ).size;
  response.json({
    verifiedStudents,
    averageOutingRating: rating._avg.rating,
    unresolvedReports,
    verifiedOrganizers,
    publishedAnnouncements,
    reviewsWritten,
    questCompletions,
    badgesAwarded: uniqueBadges,
  });
});

adminReportingRouter.get("/reports/quests", async (request, response) => {
  if (Object.keys(request.query).some((key) => key !== "sort")) {
    throw new AppError(400, "VALIDATION_ERROR", "Unknown quest report filter");
  }
  const sort = queryChoice(request.query.sort, "sort", ["completions", "points", "name"], "completions");
  const quests = await prisma.quest.findMany({
    select: {
      questId: true, questName: true, questType: true, rewardPoints: true,
      startAt: true, endAt: true, isEnabled: true,
      badge: { select: { badgeName: true } },
      _count: { select: { completions: true } },
    },
  });
  const rows = quests.map((quest) => ({
    id: String(quest.questId),
    name: quest.questName,
    type: quest.questType,
    badge: quest.badge?.badgeName ?? null,
    state: !quest.isEnabled ? "paused" : quest.endAt < new Date() ? "ended"
      : quest.startAt > new Date() ? "scheduled" : "active",
    completions: quest._count.completions,
    pointsAwarded: quest._count.completions * quest.rewardPoints,
  }));
  rows.sort((left, right) => sort === "name"
    ? left.name.localeCompare(right.name) || Number(left.id) - Number(right.id)
    : (sort === "points"
      ? right.pointsAwarded - left.pointsAwarded
      : right.completions - left.completions) || Number(left.id) - Number(right.id));
  response.json({ rows, groupedBy: "quest", sort });
});

adminReportingRouter.get("/reports/reviews", async (request, response) => {
  if (Object.keys(request.query).some((key) => key !== "sort")) {
    throw new AppError(400, "VALIDATION_ERROR", "Unknown review report filter");
  }
  const sort = queryChoice(request.query.sort, "sort", ["count", "rating", "name"], "count");
  const [reviewGroups, memoryGroups] = await Promise.all([
    prisma.review.groupBy({ by: ["outingId"], _count: { reviewId: true }, _avg: { rating: true } }),
    prisma.memory.groupBy({ by: ["outingId"], _count: { memoryId: true } }),
  ]);
  const outings = await prisma.outing.findMany({
    where: { outingId: { in: reviewGroups.map((group) => group.outingId) } },
    select: { outingId: true, title: true },
  });
  const titles = new Map(outings.map((outing) => [outing.outingId, outing.title]));
  const memoryCounts = new Map(memoryGroups.map((group) => [group.outingId, group._count.memoryId]));
  const rows = reviewGroups.map((group) => ({
    outingId: String(group.outingId),
    outing: titles.get(group.outingId) ?? "Unavailable outing",
    reviewCount: group._count.reviewId,
    averageRating: group._avg.rating,
    memoryCount: memoryCounts.get(group.outingId) ?? 0,
  }));
  rows.sort((left, right) => sort === "name"
    ? left.outing.localeCompare(right.outing) || Number(left.outingId) - Number(right.outingId)
    : (sort === "rating"
      ? (right.averageRating ?? -1) - (left.averageRating ?? -1)
      : right.reviewCount - left.reviewCount) || Number(left.outingId) - Number(right.outingId));
  response.json({ rows, groupedBy: "outing", sort });
});

adminReportingRouter.get("/reports/moderation", async (request, response) => {
  if (Object.keys(request.query).some((key) => !["page", "decision", "sanctionType", "sort"].includes(key))) {
    throw new AppError(400, "VALIDATION_ERROR", "Unknown report filter");
  }
  const pageRaw = request.query.page ?? "1";
  if (typeof pageRaw !== "string" || !/^[1-9]\d*$/.test(pageRaw) ||
    !Number.isSafeInteger(Number(pageRaw)) || Number(pageRaw) > 100_000) {
    throw new AppError(400, "VALIDATION_ERROR", "Invalid page");
  }
  const page = Number(pageRaw);
  const decision = queryChoice(request.query.decision, "decision", ["all", "resolved", "dismissed"], "all");
  const sanctionType = queryChoice(request.query.sanctionType, "sanctionType", ["all", "warning", "suspension", "ban"], "all");
  const sort = queryChoice(request.query.sort, "sort", ["newest", "oldest"], "newest");
  const direction = sort === "newest" ? "desc" : "asc";
  const pageSize = 25;
  const decisionsWhere = {
    decidedAt: { not: null },
    ...(decision === "all" ? {} : { decisionType: decision }),
  };
  const sanctionsWhere = sanctionType === "all" ? {} : { sanctionType };
  const [decisions, decisionTotal, sanctions, sanctionTotal] = await Promise.all([
    prisma.report.findMany({
      where: decisionsWhere,
      select: {
        reportId: true, submittedAt: true, submittedByStudentId: true,
        targetUserId: true, targetOutingId: true, targetAnnouncementId: true,
        severity: true, reason: true, decisionType: true, decisionReason: true,
        decidedAt: true, decidedByModeratorId: true,
        submittedBy: { select: { user: { select: { fullName: true } } } },
        targetUser: { select: { fullName: true } },
        targetOuting: { select: { title: true } },
        targetAnnouncement: { select: { title: true } },
        decidedBy: { select: { fullName: true } },
      },
      orderBy: [{ decidedAt: direction }, { reportId: direction }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.report.count({ where: decisionsWhere }),
    prisma.accountSanction.findMany({
      where: sanctionsWhere,
      select: {
        sanctionId: true, reportId: true, receivedByUserId: true,
        issuedByUserId: true, revokedByUserId: true,
        sanctionType: true, reason: true, issuedAt: true,
        expiresAt: true, revokedAt: true,
        receivedBy: { select: { fullName: true } },
        issuedBy: { select: { fullName: true } },
        revokedBy: { select: { fullName: true } },
        report: { select: { reason: true, severity: true } },
      },
      orderBy: [{ issuedAt: direction }, { sanctionId: direction }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.accountSanction.count({ where: sanctionsWhere }),
  ]);
  // The admin archive retains deleted-account records, but excludes contact/email
  // and private venue details; callers can open authorized account detail separately.
  response.json({
    decisions: decisions.map((row) => ({
      id: String(row.reportId),
      submittedByStudentId: String(row.submittedByStudentId),
      submittedByName: row.submittedBy.user.fullName,
      targetType: row.targetUserId !== null ? "user" : row.targetOutingId !== null ? "outing" : "announcement",
      targetId: String(row.targetUserId ?? row.targetOutingId ?? row.targetAnnouncementId),
      targetName: row.targetUser?.fullName ?? row.targetOuting?.title ?? row.targetAnnouncement?.title ?? null,
      submittedAt: row.submittedAt,
      severity: row.severity,
      reason: row.reason,
      decisionType: row.decisionType,
      decisionReason: row.decisionReason,
      decidedAt: row.decidedAt,
      decidedByModeratorId: row.decidedByModeratorId === null ? null : String(row.decidedByModeratorId),
      decidedByName: row.decidedBy?.fullName ?? null,
    })),
    sanctions: sanctions.map((row) => ({
      id: String(row.sanctionId),
      reportId: row.reportId === null ? null : String(row.reportId),
      reportReason: row.report?.reason ?? null,
      reportSeverity: row.report?.severity ?? null,
      receivedByUserId: String(row.receivedByUserId),
      receivedByName: row.receivedBy.fullName,
      issuedByUserId: String(row.issuedByUserId),
      issuedByName: row.issuedBy.fullName,
      revokedByUserId: row.revokedByUserId === null ? null : String(row.revokedByUserId),
      revokedByName: row.revokedBy?.fullName ?? null,
      sanctionType: row.sanctionType,
      reason: row.reason,
      issuedAt: row.issuedAt,
      expiresAt: row.expiresAt,
      revokedAt: row.revokedAt,
    })),
    page,
    pageSize,
    decisionTotal,
    sanctionTotal,
  });
});
