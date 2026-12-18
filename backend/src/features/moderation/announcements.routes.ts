import { Router } from "express";
import type { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import {
  requireAuth,
  requireModerationActor,
  requireVerifiedEmail,
  type AuthContext,
} from "../auth/middleware";
import {
  MODERATION_PAGE_SIZE,
  moderationChoice,
  moderationId,
  moderationOptionalId,
  moderationPage,
  moderationSearch,
  rejectUnknownQuery,
} from "./content-validation";

export const moderatorAnnouncementsRouter = Router();

moderatorAnnouncementsRouter.use(
  requireAuth,
  requireModerationActor,
  requireVerifiedEmail,
);

function announcementState(announcement: {
  deletedAt: Date | null;
  lifecycleState: string;
}) {
  return announcement.deletedAt ? "removed" : announcement.lifecycleState;
}

moderatorAnnouncementsRouter.get("/", async (request, response) => {
  rejectUnknownQuery(request.query, [
    "state",
    "search",
    "category",
    "organizationId",
    "page",
  ]);
  const state = moderationChoice(
    request.query.state,
    "state",
    ["draft", "published", "closed", "withdrawn", "removed", "all"] as const,
    "all",
  );
  const search = moderationSearch(request.query.search);
  const category =
    typeof request.query.category === "string"
      ? request.query.category.trim()
      : request.query.category === undefined
        ? ""
        : null;
  if (category === null || category.length > 80) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "category must be at most 80 characters",
    );
  }
  const organizationId = moderationOptionalId(
    request.query.organizationId,
    "organizationId",
  );
  const page = moderationPage(request.query.page);

  const where = {
    ...(state === "removed"
      ? { deletedAt: { not: null } }
      : state === "all"
        ? {}
        : { deletedAt: null, lifecycleState: state }),
    ...(category
      ? { category: { equals: category, mode: "insensitive" as const } }
      : {}),
    ...(organizationId ? { organizationId } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: "insensitive" as const } },
            { description: { contains: search, mode: "insensitive" as const } },
            {
              organization: {
                organizationName: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
            },
          ],
        }
      : {}),
  } satisfies Prisma.AnnouncementWhereInput;

  const [announcements, total] = await prisma.$transaction([
    prisma.announcement.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { announcementId: "desc" }],
      skip: (page - 1) * MODERATION_PAGE_SIZE,
      take: MODERATION_PAGE_SIZE,
      select: {
        announcementId: true,
        organizationId: true,
        title: true,
        category: true,
        imageUrl: true,
        lifecycleState: true,
        publishStartAt: true,
        publishEndAt: true,
        createdAt: true,
        deletedAt: true,
        deletedByUserId: true,
        organization: { select: { organizationName: true } },
      },
    }),
    prisma.announcement.count({ where }),
  ]);

  response.status(200).json({
    announcements: announcements.map((announcement) => ({
      id: String(announcement.announcementId),
      organizationId: String(announcement.organizationId),
      organizationName: announcement.organization.organizationName,
      title: announcement.title,
      category: announcement.category,
      imageUrl: announcement.imageUrl,
      lifecycleState: announcement.lifecycleState,
      state: announcementState(announcement),
      removed: announcement.deletedAt !== null,
      removedAt: announcement.deletedAt,
      removedByUserId:
        announcement.deletedByUserId === null
          ? null
          : String(announcement.deletedByUserId),
      publishStartAt: announcement.publishStartAt,
      publishEndAt: announcement.publishEndAt,
      createdAt: announcement.createdAt,
    })),
    page,
    pageSize: MODERATION_PAGE_SIZE,
    total,
    hasMore: page * MODERATION_PAGE_SIZE < total,
  });
});

moderatorAnnouncementsRouter.get("/:announcementId", async (request, response) => {
  const announcementId = moderationId(
    request.params.announcementId,
    "announcementId",
  );
  const announcement = await prisma.announcement.findUnique({
    where: { announcementId },
    select: {
      announcementId: true,
      organizationId: true,
      createdByOrganizerId: true,
      title: true,
      description: true,
      category: true,
      imageUrl: true,
      locationOrLink: true,
      registrationLink: true,
      offerDetails: true,
      promoCode: true,
      publishStartAt: true,
      publishEndAt: true,
      lifecycleState: true,
      createdAt: true,
      updatedAt: true,
      deletedAt: true,
      deletedByUserId: true,
      organization: {
        select: {
          organizationId: true,
          organizationName: true,
          organizationType: true,
        },
      },
      createdByOrganizer: {
        select: {
          user: {
            select: { userId: true, fullName: true, email: true },
          },
        },
      },
      deletedBy: {
        select: { userId: true, fullName: true },
      },
      _count: { select: { reports: true, savedByStudents: true } },
    },
  });
  if (!announcement) {
    throw new AppError(
      404,
      "ANNOUNCEMENT_NOT_FOUND",
      "Announcement does not exist",
    );
  }

  response.status(200).json({
    announcement: {
      id: String(announcement.announcementId),
      organizationId: String(announcement.organizationId),
      organizationName: announcement.organization.organizationName,
      title: announcement.title,
      category: announcement.category,
      imageUrl: announcement.imageUrl,
      lifecycleState: announcement.lifecycleState,
      state: announcementState(announcement),
      removed: announcement.deletedAt !== null,
      removedAt: announcement.deletedAt,
      removedByUserId:
        announcement.deletedByUserId === null
          ? null
          : String(announcement.deletedByUserId),
      publishStartAt: announcement.publishStartAt,
      publishEndAt: announcement.publishEndAt,
      createdAt: announcement.createdAt,
      description: announcement.description,
      locationOrLink: announcement.locationOrLink,
      registrationLink: announcement.registrationLink,
      offerDetails: announcement.offerDetails,
      promoCode: announcement.promoCode,
      updatedAt: announcement.updatedAt,
      organization: {
        id: String(announcement.organization.organizationId),
        name: announcement.organization.organizationName,
        type: announcement.organization.organizationType,
      },
      organizer: {
        id: String(announcement.createdByOrganizer.user.userId),
        fullName: announcement.createdByOrganizer.user.fullName,
        email: announcement.createdByOrganizer.user.email,
      },
      removedBy: announcement.deletedBy
        ? {
            id: String(announcement.deletedBy.userId),
            fullName: announcement.deletedBy.fullName,
          }
        : null,
      reportCount: announcement._count.reports,
      savedCount: announcement._count.savedByStudents,
    },
  });
});

moderatorAnnouncementsRouter.post(
  "/:announcementId/remove",
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const announcementId = moderationId(
      request.params.announcementId,
      "announcementId",
    );
    const body = request.body as Record<string, unknown> | undefined;
    if (
      !body ||
      Object.keys(body).some((key) => key !== "reason") ||
      typeof body.reason !== "string" ||
      body.reason.trim().length < 1 ||
      body.reason.trim().length > 2000
    ) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "reason is required and must be at most 2000 characters",
      );
    }

    await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ announcementId: number }>>`
        SELECT "announcementId" FROM "Announcement"
        WHERE "announcementId" = ${announcementId}
        FOR UPDATE
      `;
      if (locked.length !== 1) {
        throw new AppError(
          404,
          "ANNOUNCEMENT_NOT_FOUND",
          "Announcement does not exist",
        );
      }
      const announcement = await tx.announcement.findUniqueOrThrow({
        where: { announcementId },
        select: { deletedAt: true },
      });
      if (announcement.deletedAt) {
        throw new AppError(
          409,
          "ANNOUNCEMENT_ALREADY_REMOVED",
          "Announcement is already removed",
        );
      }
      await tx.announcement.update({
        where: { announcementId },
        data: {
          deletedByUserId: auth.user.userId,
          deletedAt: new Date(),
        },
      });
    });

    response.status(204).send();
  },
);

moderatorAnnouncementsRouter.post(
  "/:announcementId/restore",
  async (request, response) => {
    const announcementId = moderationId(
      request.params.announcementId,
      "announcementId",
    );

    await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ announcementId: number }>>`
        SELECT "announcementId" FROM "Announcement"
        WHERE "announcementId" = ${announcementId}
        FOR UPDATE
      `;
      if (locked.length !== 1) {
        throw new AppError(
          404,
          "ANNOUNCEMENT_NOT_FOUND",
          "Announcement does not exist",
        );
      }
      const announcement = await tx.announcement.findUniqueOrThrow({
        where: { announcementId },
        select: { deletedAt: true },
      });
      if (!announcement.deletedAt) {
        throw new AppError(
          409,
          "ANNOUNCEMENT_NOT_REMOVED",
          "Announcement is not removed",
        );
      }
      await tx.announcement.update({
        where: { announcementId },
        data: {
          deletedByUserId: null,
          deletedAt: null,
        },
      });
    });

    response.status(204).send();
  },
);
