import { Router } from "express";
import type { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../config/prisma";
import {
  requireApprovedModerator,
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from "../auth/middleware";
import {
  MODERATION_PAGE_SIZE,
  moderationChoice,
  moderationPage,
  moderationSearch,
  rejectUnknownQuery,
} from "./content-validation";

export const moderatorVenuesRouter = Router();

moderatorVenuesRouter.use(
  requireAuth,
  requireRole("moderator"),
  requireApprovedModerator,
  requireVerifiedEmail,
);

moderatorVenuesRouter.get("/", async (request, response) => {
  rejectUnknownQuery(request.query, ["source", "search", "page"]);
  const source = moderationChoice(
    request.query.source,
    "source",
    ["student", "admin", "all"] as const,
    "all",
  );
  const search = moderationSearch(request.query.search);
  const page = moderationPage(request.query.page);

  const where = {
    ...(source === "student"
      ? { createdByStudentId: { not: null } }
      : source === "admin"
        ? { createdByStudentId: null }
        : {}),
    ...(search
      ? {
          OR: [
            { venueName: { contains: search, mode: "insensitive" as const } },
            { generalArea: { contains: search, mode: "insensitive" as const } },
            { address: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  } satisfies Prisma.VenueWhereInput;

  const [venues, total] = await prisma.$transaction([
    prisma.venue.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { venueId: "desc" }],
      skip: (page - 1) * MODERATION_PAGE_SIZE,
      take: MODERATION_PAGE_SIZE,
      select: {
        venueId: true,
        venueName: true,
        generalArea: true,
        address: true,
        locationLink: true,
        createdByStudentId: true,
        createdByAdminId: true,
        createdByStudent: {
          select: { user: { select: { fullName: true } } },
        },
        createdByAdmin: {
          select: { user: { select: { fullName: true } } },
        },
        createdAt: true,
        _count: { select: { outings: true } },
      },
    }),
    prisma.venue.count({ where }),
  ]);

  response.status(200).json({
    venues: venues.map((venue) => ({
      id: String(venue.venueId),
      name: venue.venueName,
      generalArea: venue.generalArea,
      address: venue.address,
      locationLink: venue.locationLink,
      source: venue.createdByStudentId === null ? "admin" : "student",
      createdByStudentId:
        venue.createdByStudentId === null
          ? null
          : String(venue.createdByStudentId),
      createdByAdminId:
        venue.createdByAdminId === null
          ? null
          : String(venue.createdByAdminId),
      createdByName:
        venue.createdByStudent?.user.fullName ??
        venue.createdByAdmin?.user.fullName ??
        null,
      createdAt: venue.createdAt,
      outingCount: venue._count.outings,
    })),
    page,
    pageSize: MODERATION_PAGE_SIZE,
    total,
    hasMore: page * MODERATION_PAGE_SIZE < total,
  });
});
