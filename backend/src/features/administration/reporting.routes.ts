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
  const [verifiedStudents, rating, unresolvedReports] = await Promise.all([
    prisma.user.count({ where: { role: "student", emailVerifiedAt: { not: null }, deletedAt: null } }),
    prisma.review.aggregate({ _avg: { rating: true } }),
    prisma.report.count({ where: { decidedAt: null } }),
  ]);
  response.json({
    verifiedStudents,
    averageOutingRating: rating._avg.rating,
    unresolvedReports,
  });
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
      targetType: row.targetUserId !== null ? "user" : row.targetOutingId !== null ? "outing" : "announcement",
      targetId: String(row.targetUserId ?? row.targetOutingId ?? row.targetAnnouncementId),
      submittedAt: row.submittedAt,
      severity: row.severity,
      reason: row.reason,
      decisionType: row.decisionType,
      decisionReason: row.decisionReason,
      decidedAt: row.decidedAt,
      decidedByModeratorId: row.decidedByModeratorId === null ? null : String(row.decidedByModeratorId),
    })),
    sanctions: sanctions.map((row) => ({
      id: String(row.sanctionId),
      reportId: row.reportId === null ? null : String(row.reportId),
      receivedByUserId: String(row.receivedByUserId),
      issuedByUserId: String(row.issuedByUserId),
      revokedByUserId: row.revokedByUserId === null ? null : String(row.revokedByUserId),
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
