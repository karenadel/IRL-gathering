import { Router } from "express";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireRole } from "../auth/middleware";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import { createVenue, deleteVenue, getVenues, updateVenue } from "../catalog/venues.service";
export const adminVenuesRouter = Router();

adminVenuesRouter.get(
  "/",
  requireAuth,
  requireRole("administrator"),
  async (request, response) => {
    const venues = await getVenues(request.query.search, {
      searchExactAddress: true,
      includeInactive: true,
    });

    response.status(200).json({
      venues: venues.map((venue) => ({
        id: String(venue.venueId),
        name: venue.venueName,
        generalArea: venue.generalArea,
        address: venue.address,
        locationLink: venue.locationLink,
        isActive: venue.isActive,
      })),
    });
  },
);
/**
 * Flow:
 * 1. The administrator enters the new venue details from the venues tab.
 * 2. Validate the venue details and prevent duplicates.
 * 3. Create the venue and store the administrator who added it.
 * 4. Return the created venue.
 */

adminVenuesRouter.post(
  "/",
  requireAuth,
  requireRole("administrator"),
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const body = request.body as Record<string, unknown> | undefined;

    const venue = await createVenue(body, {
      adminId: auth.user.userId,
    });

    response.status(201).json({
      id: String(venue.venueId),
      name: venue.venueName,
      generalArea: venue.generalArea,
      address: venue.address,
      locationLink: venue.locationLink,
      isActive: venue.isActive,
    });
  },
);

adminVenuesRouter.patch(
  "/:id/availability",
  requireAuth,
  requireRole("administrator"),
  async (request, response) => {
    const id = request.params.id;
    if (typeof id !== "string" || !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
      throw new AppError(400, "VALIDATION_ERROR", "Venue ID must be a positive integer");
    }
    const venueId = Number(id);
    const body = request.body as Record<string, unknown> | undefined;
    if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).length !== 1 || typeof body.isActive !== "boolean") {
      throw new AppError(400, "VALIDATION_ERROR", "Provide only isActive as a boolean");
    }
    const venue = await prisma.venue.update({
      where: { venueId }, data: { isActive: body.isActive },
    }).catch((error: unknown) => {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
        throw new AppError(404, "VENUE_NOT_FOUND", "Venue not found");
      }
      throw error;
    });
    response.json({ id: String(venue.venueId), name: venue.venueName, generalArea: venue.generalArea,
      address: venue.address, locationLink: venue.locationLink, createdAt: venue.createdAt,
      isActive: venue.isActive });
  },
);

function adminVenueIdFrom(raw: unknown): number {
  if (typeof raw !== "string" || !/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(Number(raw))) {
    throw new AppError(400, "VALIDATION_ERROR", "Venue ID must be a positive integer");
  }
  return Number(raw);
}

adminVenuesRouter.patch(
  "/:id",
  requireAuth,
  requireRole("administrator"),
  async (request, response) => {
    const venueId = adminVenueIdFrom(request.params.id);
    const venue = await updateVenue(venueId, request.body as Record<string, unknown> | undefined);
    response.json({
      id: String(venue.venueId),
      name: venue.venueName,
      generalArea: venue.generalArea,
      address: venue.address,
      locationLink: venue.locationLink,
      createdAt: venue.createdAt,
      isActive: venue.isActive,
    });
  },
);

adminVenuesRouter.delete(
  "/:id",
  requireAuth,
  requireRole("administrator"),
  async (request, response) => {
    await deleteVenue(adminVenueIdFrom(request.params.id));
    response.status(204).send();
  },
);
