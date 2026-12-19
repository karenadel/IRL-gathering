import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireRole, requireVerifiedEmail } from "../auth/middleware";
import { deleteAccount } from "./account-deletion.service";
import { changeAccountState } from "./account-state.service";
import { requireOwnerDeletionPassword } from "./deletion-password";

export const adminAccountsRouter = Router();

function accountIdFrom(rawId: unknown): number {
  const id = typeof rawId === "string" && /^[1-9]\d*$/.test(rawId) ? Number(rawId) : NaN;
  if (!Number.isSafeInteger(id)) throw new AppError(400, "VALIDATION_ERROR", "userId must be a positive integer");
  return id;
}

for (const action of ["deactivate", "activate"] as const) {
  adminAccountsRouter.post(
    `/accounts/:userId/${action}`,
    requireAuth,
    requireRole("administrator"),
    requireVerifiedEmail,
    async (request, response) => {
      const body = request.body as Record<string, unknown> | undefined;
      if (body !== undefined && (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).some((key) => key !== "reason"))) {
        throw new AppError(400, "VALIDATION_ERROR", "Only reason is allowed");
      }
      const reason = body?.reason;
      if (action === "deactivate" &&
        (typeof reason !== "string" || reason.trim().length < 1 || reason.trim().length > 1000)) {
        throw new AppError(400, "VALIDATION_ERROR", "Reason must be 1–1000 characters");
      }
      if (action === "activate" && reason !== undefined) {
        throw new AppError(400, "VALIDATION_ERROR", "Activation does not take a reason");
      }
      response.json(await changeAccountState(
        (request.auth as AuthContext).user.userId,
        accountIdFrom(request.params.userId),
        action,
        action === "deactivate" ? (reason as string).trim() : undefined,
      ));
    },
  );
}

const deleteRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (request) => String(request.auth?.user.userId),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: "TOO_MANY_REQUESTS", message: "Too many deletion attempts" } },
});

adminAccountsRouter.get(
  "/administrators",
  requireAuth,
  requireRole("administrator"),
  async (request, response) => {
    const search = request.query.search;
    if (search !== undefined && (typeof search !== "string" || search.length > 150)) {
      throw new AppError(400, "VALIDATION_ERROR", "search must be at most 150 characters");
    }
    const pageRaw = request.query.page ?? "1";
    if (typeof pageRaw !== "string" || !/^[1-9]\d*$/.test(pageRaw) || !Number.isSafeInteger(Number(pageRaw))) {
      throw new AppError(400, "VALIDATION_ERROR", "page must be a positive integer");
    }
    const page = Number(pageRaw);
    const pageSize = 25;
    if ((page - 1) * pageSize > 2_147_483_647) {
      throw new AppError(400, "VALIDATION_ERROR", "page is too large");
    }
    const where = {
      role: "administrator",
      ...(search?.trim()
        ? {
            OR: [
              { fullName: { contains: search.trim(), mode: "insensitive" as const } },
              { email: { contains: search.trim(), mode: "insensitive" as const } },
            ],
          }
        : {}),
    };
    const [admins, total] = await Promise.all([
      prisma.user.findMany({
        where,
        include: { administrator: { select: { createdByAdminId: true, isAbsolute: true } } },
        orderBy: [{ fullName: "asc" }, { userId: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.user.count({ where }),
    ]);
    const adminNameIds = [...new Set(admins.flatMap((user) => [
      user.deletedByAdminId,
      user.administrator?.createdByAdminId ?? null,
    ]).filter((id): id is number => id !== null))];
    const adminNameRows = adminNameIds.length
      ? await prisma.user.findMany({
          where: { userId: { in: adminNameIds } },
          select: { userId: true, fullName: true },
        })
      : [];
    const adminNameById = new Map(adminNameRows.map((row) => [row.userId, row.fullName]));
    response.json({
      administrators: admins.map((user) => {
        const createdByAdminId = user.administrator?.createdByAdminId ?? null;
        return {
          id: String(user.userId),
          fullName: user.fullName,
          ...(user.profilePhotoUrl ? { profilePhotoUrl: user.profilePhotoUrl } : {}),
          email: user.email,
          accountState: user.accountState,
          deactivationReason: user.deactivationReason,
          deactivatedAt: user.deactivatedAt,
          deactivatedByAdminId: user.deactivatedByAdminId === null ? null : String(user.deactivatedByAdminId),
          deactivatedByName: user.deactivatedByAdminId === null
            ? null
            : adminNameById.get(user.deactivatedByAdminId) ?? null,
          deletedAt: user.deletedAt,
          deletedByAdminId: user.deletedByAdminId === null ? null : String(user.deletedByAdminId),
          deletedByName: user.deletedByAdminId === null
            ? null
            : adminNameById.get(user.deletedByAdminId) ?? null,
          createdAt: user.createdAt,
          isAbsolute: user.administrator?.isAbsolute ?? false,
          createdByAdminId: createdByAdminId === null ? null : String(createdByAdminId),
          createdByName: createdByAdminId === null
            ? null
            : adminNameById.get(createdByAdminId) ?? null,
        };
      }),
      page,
      pageSize,
      total,
      hasMore: page * pageSize < total,
    });
  },
);

adminAccountsRouter.delete(
  "/accounts/:userId",
  requireAuth,
  requireRole("administrator"),
  deleteRateLimit,
  async (request, response) => {
    const rawId = request.params.userId;
    const targetId = typeof rawId === "string" && /^[1-9]\d*$/.test(rawId)
      ? Number(rawId)
      : NaN;
    if (!Number.isSafeInteger(targetId)) {
      throw new AppError(400, "VALIDATION_ERROR", "userId must be a positive integer");
    }
    const supplied = (request.body as Record<string, unknown> | undefined)?.deletionPassword;
    await requireOwnerDeletionPassword(supplied);
    await deleteAccount((request.auth as AuthContext).user.userId, targetId);
    response.status(204).send();
  },
);

adminAccountsRouter.get(
  "/accounts/:userId",
  requireAuth,
  requireRole("administrator"),
  async (request, response) => {
    const rawId = request.params.userId;
    const userId = typeof rawId === "string" && /^[1-9]\d*$/.test(rawId)
      ? Number(rawId)
      : NaN;
    if (!Number.isSafeInteger(userId)) {
      throw new AppError(400, "VALIDATION_ERROR", "userId must be a positive integer");
    }

    // Contact and role details are private: never serve this through the shared directory.
    const user = await prisma.user.findUnique({
      where: { userId },
      include: {
        student: true,
        organizer: { include: { organization: true } },
        moderator: true,
        administrator: true,
      },
    });
    if (!user) throw new AppError(404, "USER_NOT_FOUND", "Account not found");

    const relatedAdminIds = [...new Set([
      user.deletedByAdminId,
      user.deactivatedByAdminId,
      user.administrator?.createdByAdminId ?? null,
      user.moderator?.createdByAdminId ?? null,
      user.moderator?.decidedByAdminId ?? null,
    ].filter((id): id is number => id !== null))];
    const [reportsAgainst, activeSanctions, completedOutings, relatedAdmins] = await Promise.all([
      prisma.report.count({ where: { targetUserId: userId } }),
      prisma.accountSanction.count({
        where: { receivedByUserId: userId, revokedAt: null },
      }),
      user.student
        ? prisma.outing.count({ where: { hostStudentId: userId, status: "completed" } })
        : Promise.resolve(0),
      relatedAdminIds.length
        ? prisma.user.findMany({
            where: { userId: { in: relatedAdminIds } },
            select: { userId: true, fullName: true },
          })
        : Promise.resolve([] as { userId: number; fullName: string }[]),
    ]);
    const relatedAdminName = new Map(relatedAdmins.map((row) => [row.userId, row.fullName]));

    response.status(200).json({
      account: {
        id: String(user.userId),
        fullName: user.fullName,
        ...(user.profilePhotoUrl ? { profilePhotoUrl: user.profilePhotoUrl } : {}),
        email: user.email,
        contact: user.contact,
        gender: user.gender,
        role: user.role,
        accountState: user.accountState,
        deactivationReason: user.deactivationReason,
        deactivatedAt: user.deactivatedAt,
        deactivatedByAdminId: user.deactivatedByAdminId === null
          ? null
          : String(user.deactivatedByAdminId),
        deactivatedByName: user.deactivatedByAdminId === null
          ? null
          : relatedAdminName.get(user.deactivatedByAdminId) ?? null,
        deletedAt: user.deletedAt,
        deletedByAdminId: user.deletedByAdminId === null ? null : String(user.deletedByAdminId),
        deletedByName: user.deletedByAdminId === null
          ? null
          : relatedAdminName.get(user.deletedByAdminId) ?? null,
        emailVerifiedAt: user.emailVerifiedAt,
        createdAt: user.createdAt,
        student: user.student
          ? {
              academicYear: user.student.academicYear,
              budgetPreference: user.student.budgetPreference?.toString() ?? null,
              onboardingCompletedAt: user.student.onboardingCompletedAt,
            }
          : null,
        organizer: user.organizer
          ? {
              organization: user.organizer.organization
                ? {
                    id: String(user.organizer.organization.organizationId),
                    name: user.organizer.organization.organizationName,
                    type: user.organizer.organization.organizationType,
                    logoUrl: user.organizer.organization.logoUrl,
                  }
                : null,
            }
          : null,
        moderator: user.moderator
          ? {
              approvalStatus: user.moderator.approvalStatus,
              requestedAt: user.moderator.requestedAt,
              decidedAt: user.moderator.decidedAt,
              decisionReason: user.moderator.decisionReason,
              createdByAdminId: user.moderator.createdByAdminId === null
                ? null
                : String(user.moderator.createdByAdminId),
              createdByName: user.moderator.createdByAdminId === null
                ? null
                : relatedAdminName.get(user.moderator.createdByAdminId) ?? null,
              decidedByAdminId: user.moderator.decidedByAdminId === null
                ? null
                : String(user.moderator.decidedByAdminId),
              decidedByName: user.moderator.decidedByAdminId === null
                ? null
                : relatedAdminName.get(user.moderator.decidedByAdminId) ?? null,
            }
          : null,
        administrator: user.administrator
          ? {
              isAbsolute: user.administrator.isAbsolute,
              createdByAdminId: user.administrator.createdByAdminId === null
                ? null
                : String(user.administrator.createdByAdminId),
              createdByName: user.administrator.createdByAdminId === null
                ? null
                : relatedAdminName.get(user.administrator.createdByAdminId) ?? null,
            }
          : null,
        counts: { reportsAgainst, activeSanctions, completedOutings },
      },
    });
  },
);
