import { Router } from "express";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import {
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from "../auth/middleware";
import {
  announcementBrowseFilters,
  announcementBrowseOptions,
  announcementIdFrom,
} from "./announcement.validation";

export const savedAnnouncementsRouter = Router();

const studentGuards = [
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
] as const;

const currentlyVisible = (now: Date) => ({
  lifecycleState: "published",
  deletedAt: null,
  createdByOrganizer: { user: { deletedAt: null } },
  publishStartAt: { lte: now },
  publishEndAt: { gt: now },
});

function toSavedAnnouncementDto(saved: {
  savedAt: Date;
  announcement: {
    imageUrl: string | null;
    announcementId: number;
    organizationId: number;
    title: string;
    description: string;
    category: string;
    locationOrLink: string | null;
    registrationLink: string | null;
    offerDetails: string | null;
    promoCode: string | null;
    publishStartAt: Date;
    publishEndAt: Date;
    organization: { organizationName: string };
  };
}) {
  const { announcement } = saved;
  return {
    imageUrl: announcement.imageUrl,
    id: String(announcement.announcementId),
    organization: {
      id: String(announcement.organizationId),
      name: announcement.organization.organizationName,
    },
    title: announcement.title,
    description: announcement.description,
    category: announcement.category,
    locationOrLink: announcement.locationOrLink,
    registrationLink: announcement.registrationLink,
    offerDetails: announcement.offerDetails,
    promoCode: announcement.promoCode,
    publishStartAt: announcement.publishStartAt.toISOString(),
    publishEndAt: announcement.publishEndAt.toISOString(),
    isSaved: true,
    savedAt: saved.savedAt.toISOString(),
  };
}

function toStudentAnnouncementDto(announcement: {
  imageUrl: string | null;
  announcementId: number;
  organizationId: number;
  title: string;
  description: string;
  category: string;
  locationOrLink: string | null;
  registrationLink: string | null;
  offerDetails: string | null;
  promoCode: string | null;
  publishStartAt: Date;
  publishEndAt: Date;
  organization: { organizationName: string };
  savedByStudents: { savedAt: Date }[];
  _count: { savedByStudents: number };
}) {
  const saved = announcement.savedByStudents[0];
  return {
    imageUrl: announcement.imageUrl,
    id: String(announcement.announcementId),
    organization: {
      id: String(announcement.organizationId),
      name: announcement.organization.organizationName,
    },
    title: announcement.title,
    description: announcement.description,
    category: announcement.category,
    locationOrLink: announcement.locationOrLink,
    registrationLink: announcement.registrationLink,
    offerDetails: announcement.offerDetails,
    promoCode: announcement.promoCode,
    publishStartAt: announcement.publishStartAt.toISOString(),
    publishEndAt: announcement.publishEndAt.toISOString(),
    isSaved: Boolean(saved),
    savedCount: announcement._count.savedByStudents,
    savedAt: saved?.savedAt.toISOString() ?? null,
  };
}

savedAnnouncementsRouter.get(
  "/",
  ...studentGuards,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const filters = announcementBrowseFilters(
      request.query as Record<string, unknown>,
    );
    const options = announcementBrowseOptions(
      request.query as Record<string, unknown>,
    );
    const announcements = await prisma.announcement.findMany({
      where: {
        ...currentlyVisible(new Date()),
        ...(filters.category
          ? {
              category: {
                equals: filters.category,
                mode: "insensitive",
              },
            }
          : {}),
        ...(filters.organizationId
          ? { organizationId: filters.organizationId }
          : {}),
        ...(filters.search
          ? {
              OR: [
                {
                  title: {
                    contains: filters.search,
                    mode: "insensitive",
                  },
                },
                {
                  description: {
                    contains: filters.search,
                    mode: "insensitive",
                  },
                },
                {
                  organization: {
                    organizationName: {
                      contains: filters.search,
                      mode: "insensitive",
                    },
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: [
        ...(options.sort === "most_saved"
          ? [{ savedByStudents: { _count: "desc" as const } }]
          : []),
        { publishStartAt: "desc" },
        { announcementId: "desc" },
      ],
      ...(options.limit === undefined ? {} : { take: options.limit }),
      include: {
        _count: { select: { savedByStudents: true } },
        organization: {
          select: { organizationName: true },
        },
        savedByStudents: {
          where: { studentId: auth.user.userId },
          select: { savedAt: true },
          take: 1,
        },
      },
    });

    response.status(200).json({
      announcements: announcements.map(toStudentAnnouncementDto),
    });
  },
);

savedAnnouncementsRouter.get(
  "/saved",
  ...studentGuards,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const now = new Date();
    const saved = await prisma.savedAnnouncement.findMany({
      where: {
        studentId: auth.user.userId,
        announcement: currentlyVisible(now),
      },
      include: {
        announcement: {
          include: {
            organization: {
              select: { organizationName: true },
            },
          },
        },
      },
      orderBy: { savedAt: "desc" },
    });

    response.status(200).json({
      announcements: saved.map(toSavedAnnouncementDto),
    });
  },
);

savedAnnouncementsRouter.get(
  "/:id",
  ...studentGuards,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const announcement = await prisma.announcement.findFirst({
      where: {
        announcementId: announcementIdFrom(request.params.id),
        ...currentlyVisible(new Date()),
      },
      include: {
        _count: { select: { savedByStudents: true } },
        organization: {
          select: { organizationName: true },
        },
        savedByStudents: {
          where: { studentId: auth.user.userId },
          select: { savedAt: true },
          take: 1,
        },
      },
    });
    if (!announcement) {
      throw new AppError(
        404,
        "ANNOUNCEMENT_NOT_AVAILABLE",
        "Announcement is not currently available",
      );
    }

    response.status(200).json({
      announcement: toStudentAnnouncementDto(announcement),
    });
  },
);

savedAnnouncementsRouter.put(
  "/:id/save",
  ...studentGuards,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const announcementId = announcementIdFrom(request.params.id);
    const announcement = await prisma.announcement.findFirst({
      where: {
        announcementId,
        ...currentlyVisible(new Date()),
      },
      select: { announcementId: true },
    });
    if (!announcement) {
      throw new AppError(
        404,
        "ANNOUNCEMENT_NOT_AVAILABLE",
        "Announcement is not available to save",
      );
    }

    const saved = await prisma.savedAnnouncement.upsert({
      where: {
        studentId_announcementId: {
          studentId: auth.user.userId,
          announcementId,
        },
      },
      create: {
        studentId: auth.user.userId,
        announcementId,
      },
      update: {},
      select: { savedAt: true },
    });
    response.status(200).json({
      announcementId: String(announcementId),
      savedAt: saved.savedAt.toISOString(),
    });
  },
);

savedAnnouncementsRouter.delete(
  "/:id/save",
  ...studentGuards,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const announcementId = announcementIdFrom(request.params.id);
    await prisma.savedAnnouncement.deleteMany({
      where: {
        studentId: auth.user.userId,
        announcementId,
      },
    });
    response.status(204).send();
  },
);
