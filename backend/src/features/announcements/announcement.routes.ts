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
  announcementCreatePayload,
  announcementIdFrom,
  announcementStateFrom,
  announcementUpdatePayload,
} from "./announcement.validation";

export const organizerAnnouncementsRouter = Router();

const organizerGuards = [
  requireAuth,
  requireRole("organizer"),
  requireVerifiedEmail,
] as const;

function toAnnouncementDto(announcement: {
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
  lifecycleState: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: String(announcement.announcementId),
    organizationId: String(announcement.organizationId),
    title: announcement.title,
    description: announcement.description,
    category: announcement.category,
    locationOrLink: announcement.locationOrLink,
    registrationLink: announcement.registrationLink,
    offerDetails: announcement.offerDetails,
    promoCode: announcement.promoCode,
    publishStartAt: announcement.publishStartAt.toISOString(),
    publishEndAt: announcement.publishEndAt.toISOString(),
    lifecycleState: announcement.lifecycleState,
    createdAt: announcement.createdAt.toISOString(),
    updatedAt: announcement.updatedAt.toISOString(),
  };
}

async function ownedAnnouncement(id: number, organizerId: number) {
  const announcement = await prisma.announcement.findFirst({
    where: {
      announcementId: id,
      createdByOrganizerId: organizerId,
      deletedAt: null,
    },
  });
  if (!announcement) {
    throw new AppError(404, "NOT_FOUND", "Announcement not found");
  }
  return announcement;
}

organizerAnnouncementsRouter.get(
  "/",
  ...organizerGuards,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const state = announcementStateFrom(request.query.state);
    const announcements = await prisma.announcement.findMany({
      where: {
        createdByOrganizerId: auth.user.userId,
        deletedAt: null,
        ...(state ? { lifecycleState: state } : {}),
      },
      orderBy: { updatedAt: "desc" },
    });
    response.status(200).json({
      announcements: announcements.map(toAnnouncementDto),
    });
  },
);

organizerAnnouncementsRouter.get(
  "/:id",
  ...organizerGuards,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const announcement = await ownedAnnouncement(
      announcementIdFrom(request.params.id),
      auth.user.userId,
    );
    response.status(200).json({ announcement: toAnnouncementDto(announcement) });
  },
);

organizerAnnouncementsRouter.post(
  "/",
  ...organizerGuards,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const organization = await prisma.organization.findUnique({
      where: { organizerId: auth.user.userId },
      select: { organizationId: true },
    });
    if (!organization) {
      throw new AppError(
        409,
        "ORGANIZATION_REQUIRED",
        "Create an organization profile before creating announcements",
      );
    }

    const data = announcementCreatePayload(
      (request.body as Record<string, unknown> | undefined) ?? {},
    );
    const announcement = await prisma.announcement.create({
      data: {
        ...data,
        organizationId: organization.organizationId,
        createdByOrganizerId: auth.user.userId,
        lifecycleState: "draft",
      },
    });
    response.status(201).json({ announcement: toAnnouncementDto(announcement) });
  },
);

organizerAnnouncementsRouter.patch(
  "/:id",
  ...organizerGuards,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const existing = await ownedAnnouncement(
      announcementIdFrom(request.params.id),
      auth.user.userId,
    );
    if (!["draft", "published"].includes(existing.lifecycleState)) {
      throw new AppError(
        409,
        "ANNOUNCEMENT_NOT_EDITABLE",
        "Only draft or published announcements can be edited",
      );
    }
    const data = announcementUpdatePayload(
      (request.body as Record<string, unknown> | undefined) ?? {},
      existing,
    );
    const result = await prisma.announcement.updateMany({
      where: {
        announcementId: existing.announcementId,
        createdByOrganizerId: auth.user.userId,
        deletedAt: null,
        lifecycleState: existing.lifecycleState,
      },
      data,
    });
    if (result.count === 0) {
      await ownedAnnouncement(existing.announcementId, auth.user.userId);
      throw new AppError(
        409,
        "ANNOUNCEMENT_CHANGED",
        "Announcement changed while it was being edited; retry",
      );
    }
    const announcement = await ownedAnnouncement(
      existing.announcementId,
      auth.user.userId,
    );
    response.status(200).json({ announcement: toAnnouncementDto(announcement) });
  },
);

async function transitionAnnouncement(
  id: number,
  organizerId: number,
  from: string,
  to: string,
) {
  const result = await prisma.announcement.updateMany({
    where: {
      announcementId: id,
      createdByOrganizerId: organizerId,
      deletedAt: null,
      lifecycleState: from,
      ...(to === "published" ? { publishEndAt: { gt: new Date() } } : {}),
    },
    data: { lifecycleState: to },
  });
  if (result.count === 0) {
    await ownedAnnouncement(id, organizerId);
    throw new AppError(
      409,
      "INVALID_ANNOUNCEMENT_STATE",
      `Announcement must be ${from} before it can be ${to}`,
    );
  }
  return ownedAnnouncement(id, organizerId);
}

organizerAnnouncementsRouter.post(
  "/:id/publish",
  ...organizerGuards,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const announcement = await transitionAnnouncement(
      announcementIdFrom(request.params.id),
      auth.user.userId,
      "draft",
      "published",
    );
    response.status(200).json({ announcement: toAnnouncementDto(announcement) });
  },
);

organizerAnnouncementsRouter.post(
  "/:id/close",
  ...organizerGuards,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const announcement = await transitionAnnouncement(
      announcementIdFrom(request.params.id),
      auth.user.userId,
      "published",
      "closed",
    );
    response.status(200).json({ announcement: toAnnouncementDto(announcement) });
  },
);

organizerAnnouncementsRouter.post(
  "/:id/withdraw",
  ...organizerGuards,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const announcement = await transitionAnnouncement(
      announcementIdFrom(request.params.id),
      auth.user.userId,
      "published",
      "withdrawn",
    );
    response.status(200).json({ announcement: toAnnouncementDto(announcement) });
  },
);

organizerAnnouncementsRouter.delete(
  "/:id",
  ...organizerGuards,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const id = announcementIdFrom(request.params.id);
    await ownedAnnouncement(id, auth.user.userId);
    const result = await prisma.announcement.updateMany({
      where: {
        announcementId: id,
        createdByOrganizerId: auth.user.userId,
        deletedAt: null,
      },
      data: {
        deletedAt: new Date(),
        deletedByUserId: auth.user.userId,
      },
    });
    if (result.count === 0) {
      throw new AppError(409, "ANNOUNCEMENT_CHANGED", "Announcement changed; retry");
    }
    response.status(204).send();
  },
);
