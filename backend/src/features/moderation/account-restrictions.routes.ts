import { Router, type RequestHandler } from "express";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireRole } from "../auth/middleware";
import { requiredString } from "../auth/validation";

const SANCTION_TYPES = new Set(["warning", "suspension", "ban"]);
const RESTRICTING_TYPES = ["suspension", "ban"];

export const accountRestrictionsRouter = Router();

const requireRestrictionIssuer: RequestHandler = (request, _response, next) => {
  const user = request.auth?.user;
  if (user?.role === "administrator") {
    next();
    return;
  }
  if (
    user?.role === "moderator" &&
    user.moderator?.approvalStatus === "approved"
  ) {
    next();
    return;
  }
  next(
    new AppError(
      403,
      "ROLE_FORBIDDEN",
      "Only approved moderators and administrators can issue sanctions",
    ),
  );
};

function positiveId(value: unknown, field: string): number {
  if (typeof value !== "string" || !/^[1-9][0-9]*$/.test(value)) {
    throw new AppError(400, "VALIDATION_ERROR", `${field} must be a positive integer`);
  }
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) {
    throw new AppError(400, "VALIDATION_ERROR", `${field} must be a positive integer`);
  }
  return id;
}

const sanctionInclude = {
  receivedBy: { select: { fullName: true } },
  issuedBy: { select: { fullName: true } },
  revokedBy: { select: { fullName: true } },
  report: { select: { reason: true, severity: true } },
} as const;

type SanctionWithNames = {
  sanctionId: number;
  receivedByUserId: number;
  issuedByUserId: number;
  revokedByUserId: number | null;
  reportId: number | null;
  sanctionType: string;
  reason: string;
  issuedAt: Date;
  expiresAt: Date | null;
  revokedAt: Date | null;
  receivedBy: { fullName: string };
  issuedBy: { fullName: string };
  revokedBy: { fullName: string } | null;
  report: { reason: string; severity: string } | null;
};

function sanctionDto(sanction: SanctionWithNames) {
  return {
    id: String(sanction.sanctionId),
    receivedByUserId: String(sanction.receivedByUserId),
    receivedByName: sanction.receivedBy.fullName,
    issuedByUserId: String(sanction.issuedByUserId),
    issuedByName: sanction.issuedBy.fullName,
    revokedByUserId:
      sanction.revokedByUserId === null ? null : String(sanction.revokedByUserId),
    revokedByName: sanction.revokedBy?.fullName ?? null,
    reportId: sanction.reportId === null ? null : String(sanction.reportId),
    reportReason: sanction.report?.reason ?? null,
    reportSeverity: sanction.report?.severity ?? null,
    type: sanction.sanctionType,
    reason: sanction.reason,
    issuedAt: sanction.issuedAt,
    expiresAt: sanction.expiresAt,
    revokedAt: sanction.revokedAt,
  };
}

accountRestrictionsRouter.get(
  "/users",
  requireAuth,
  requireRestrictionIssuer,
  async (request, response) => {
    const search =
      typeof request.query.search === "string" ? request.query.search.trim() : "";
    if (search.length > 150) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "search cannot exceed 150 characters",
      );
    }

    const role = typeof request.query.role === "string" ? request.query.role : "all";
    if (!["student", "organizer", "moderator", "all"].includes(role)) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "role must be student, organizer, moderator or all",
      );
    }

    const state =
      typeof request.query.state === "string" ? request.query.state : "all";
    if (!["active", "suspended", "banned", "deactivated", "deleted", "all"].includes(state)) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "state must be active, suspended, banned, deactivated, deleted or all",
      );
    }
    if (state === "deleted" && request.auth?.user.role !== "administrator") {
      throw new AppError(403, "ROLE_FORBIDDEN", "Deleted accounts are visible to administrators only");
    }

    const pageFrom = (value: unknown, name: string, fallback: number) => {
      if (value === undefined) return fallback;
      if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
        throw new AppError(400, "VALIDATION_ERROR", `${name} must be a positive integer`);
      }
      const parsed = Number(value);
      if (!Number.isSafeInteger(parsed)) {
        throw new AppError(400, "VALIDATION_ERROR", `${name} must be a positive integer`);
      }
      return parsed;
    };
    const page = pageFrom(request.query.page, "page", 1);
    const pageSize = pageFrom(request.query.pageSize, "pageSize", 50);
    if (pageSize > 50 || (page - 1) * pageSize > 2_147_483_647) {
      throw new AppError(400, "VALIDATION_ERROR", "pageSize must be at most 50 and page must be valid");
    }
    const where = {
      role: role === "all" ? { not: "administrator" } : role,
      ...(state === "deleted"
        ? { deletedAt: { not: null } }
        : { deletedAt: null, ...(state === "all" ? {} : { accountState: state }) }),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: "insensitive" as const } },
              { email: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };
    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: [{ fullName: "asc" }, { userId: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          moderator: {
            select: { approvalStatus: true },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    response.status(200).json({
      users: users.map((user) => ({
        id: String(user.userId),
        fullName: user.fullName,
        ...(user.profilePhotoUrl ? { profilePhotoUrl: user.profilePhotoUrl } : {}),
        email: user.email,
        role: user.role,
        accountState: user.accountState,
        deletedAt: user.deletedAt,
        moderatorApprovalStatus: user.moderator?.approvalStatus ?? null,
      })),
      page,
      pageSize,
      total,
      hasMore: page * pageSize < total,
    });
  },
);

accountRestrictionsRouter.get(
  "/account-sanctions",
  requireAuth,
  requireRestrictionIssuer,
  async (request, response) => {
    const userId =
      request.query.userId === undefined
        ? undefined
        : positiveId(String(request.query.userId), "userId");
    const status =
      typeof request.query.status === "string" ? request.query.status : "active";
    if (!["active", "revoked", "all"].includes(status)) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "status must be active, revoked or all",
      );
    }

    // Deleted targets are filtered out below for non-admins. Return the same
    // empty list for missing and deleted IDs so moderators cannot probe them.
    const sanctions = await prisma.accountSanction.findMany({
      where: {
        ...(userId === undefined ? {} : { receivedByUserId: userId }),
        ...(request.auth?.user.role === "administrator"
          ? {}
          : { receivedBy: { deletedAt: null } }),
        ...(status === "all"
          ? {}
          : { revokedAt: status === "active" ? null : { not: null } }),
      },
      orderBy: { issuedAt: "desc" },
      include: sanctionInclude,
    });

    response.status(200).json({
      sanctions: sanctions.map(sanctionDto),
    });
  },
);

accountRestrictionsRouter.post(
  "/users/:userId/account-sanctions",
  requireAuth,
  requireRestrictionIssuer,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const receivedByUserId = positiveId(request.params.userId, "userId");
    if (receivedByUserId === auth.user.userId) {
      throw new AppError(
        400,
        "SELF_SANCTION_FORBIDDEN",
        "You cannot sanction your own account",
      );
    }

    const data = (request.body as Record<string, unknown> | undefined) ?? {};
    const type = requiredString(data.type, "type", 20);
    if (!SANCTION_TYPES.has(type)) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "type must be warning, suspension or ban",
      );
    }
    const reason = requiredString(data.reason, "reason", 2000);
    const reportId = data.reportId;
    if (reportId !== undefined && (
      typeof reportId !== "number" || !Number.isSafeInteger(reportId) || reportId < 1
    )) {
      throw new AppError(400, "VALIDATION_ERROR", "reportId must be a positive integer");
    }

    const sanction = await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ userId: number }[]>`
        SELECT "userId"
        FROM "User"
        WHERE "userId" = ${receivedByUserId}
        FOR UPDATE
      `;
      if (locked.length !== 1) {
        throw new AppError(404, "USER_NOT_FOUND", "User does not exist");
      }

      const target = await tx.user.findUnique({
        where: { userId: receivedByUserId },
        select: { userId: true, role: true, accountState: true, deletedAt: true },
      });
      if (!target) {
        throw new AppError(404, "USER_NOT_FOUND", "User does not exist");
      }
      if (target.role === "administrator") {
        throw new AppError(
          403,
          "ADMIN_SANCTION_FORBIDDEN",
          "Administrator accounts cannot be sanctioned through this endpoint",
        );
      }
      if (target.deletedAt || target.accountState === "deactivated") {
        throw new AppError(
          409,
          "ACCOUNT_DEACTIVATED",
          "A deactivated account cannot receive a new sanction",
        );
      }

      if (reportId !== undefined) {
        const report = await tx.report.findUnique({
          where: { reportId: reportId as number },
          select: {
            decisionType: true,
            targetUserId: true,
            targetOuting: { select: { hostStudentId: true } },
            targetAnnouncement: { select: { createdByOrganizerId: true } },
          },
        });
        if (!report) {
          throw new AppError(404, "REPORT_NOT_FOUND", "Report does not exist");
        }
        if (report.decisionType !== "resolved") {
          throw new AppError(409, "REPORT_NOT_RESOLVED", "Resolve the report before linking a sanction");
        }
        const reportedOwnerId =
          report.targetUserId ??
          report.targetOuting?.hostStudentId ??
          report.targetAnnouncement?.createdByOrganizerId;
        if (reportedOwnerId !== receivedByUserId) {
          throw new AppError(409, "REPORT_TARGET_MISMATCH", "Report is not about this account");
        }
        const alreadyLinked = await tx.accountSanction.findFirst({
          where: { reportId: reportId as number },
          select: { sanctionId: true },
        });
        if (alreadyLinked) {
          throw new AppError(409, "REPORT_ALREADY_SANCTIONED", "Report already has a sanction");
        }
      }

      if (type !== "warning") {
        const duplicate = await tx.accountSanction.findFirst({
          where: {
            receivedByUserId,
            sanctionType: type,
            revokedAt: null,
          },
          select: { sanctionId: true },
        });
        if (duplicate) {
          throw new AppError(
            409,
            "SANCTION_ALREADY_ACTIVE",
            `This account already has an active ${type}`,
          );
        }
      }

      const created = await tx.accountSanction.create({
        data: {
          receivedByUserId,
          issuedByUserId: auth.user.userId,
          sanctionType: type,
          reason,
          reportId: reportId as number | undefined,
        },
        include: sanctionInclude,
      });

      if (type === "suspension" || type === "ban") {
        const accountState =
          type === "ban" || target.accountState === "banned"
            ? "banned"
            : "suspended";
        await tx.user.update({
          where: { userId: receivedByUserId },
          data: { accountState },
        });
        await tx.$executeRaw`
          UPDATE "Session"
          SET "revokedAt" = clock_timestamp()
          WHERE "userId" = ${receivedByUserId} AND "revokedAt" IS NULL
        `;
      }

      return created;
    });

    response.status(201).json({ sanction: sanctionDto(sanction) });
  },
);

accountRestrictionsRouter.post(
  "/account-sanctions/:sanctionId/revoke",
  requireAuth,
  requireRole("administrator"),
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const sanctionId = positiveId(request.params.sanctionId, "sanctionId");

    const sanction = await prisma.$transaction(async (tx) => {
      const current = await tx.accountSanction.findUnique({
        where: { sanctionId },
      });
      if (!current) {
        throw new AppError(404, "SANCTION_NOT_FOUND", "Sanction does not exist");
      }
      if (current.revokedAt) {
        throw new AppError(409, "SANCTION_REVOKED", "Sanction is already revoked");
      }

      await tx.$queryRaw`
        SELECT "userId"
        FROM "User"
        WHERE "userId" = ${current.receivedByUserId}
        FOR UPDATE
      `;
      const target = await tx.user.findUniqueOrThrow({
        where: { userId: current.receivedByUserId },
        select: { deletedAt: true, accountState: true },
      });
      if (target.deletedAt) {
        throw new AppError(409, "ACCOUNT_DELETED", "Deleted accounts cannot change sanction state");
      }

      const revokedAt = new Date();
      const changed = await tx.accountSanction.updateMany({
        where: { sanctionId, revokedAt: null },
        data: {
          revokedAt,
          revokedByUserId: auth.user.userId,
        },
      });
      if (changed.count !== 1) {
        throw new AppError(409, "SANCTION_REVOKED", "Sanction is already revoked");
      }
      const updated = await tx.accountSanction.findUniqueOrThrow({
        where: { sanctionId },
        include: sanctionInclude,
      });

      if (RESTRICTING_TYPES.includes(current.sanctionType) && target.accountState !== "deactivated") {
        const remaining = await tx.accountSanction.findMany({
          where: {
            receivedByUserId: current.receivedByUserId,
            sanctionId: { not: sanctionId },
            revokedAt: null,
            sanctionType: { in: RESTRICTING_TYPES },
          },
          select: { sanctionType: true },
        });
        const accountState = remaining.some(
          (item) => item.sanctionType === "ban",
        )
          ? "banned"
          : remaining.some((item) => item.sanctionType === "suspension")
            ? "suspended"
            : "active";
        await tx.user.update({
          where: { userId: current.receivedByUserId },
          data: { accountState },
        });
      }

      return updated;
    });

    response.status(200).json({ sanction: sanctionDto(sanction) });
  },
);
