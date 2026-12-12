import { Router } from "express";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireRole } from "../auth/middleware";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import { createVenue, getVenues } from "../catalog/venues.service";
export const adminVenuesRouter = Router();

adminVenuesRouter.get(
  "/",
  requireAuth,
  requireRole("administrator"),
  async (request, response) => {
    const venues = await getVenues(request.query.search, {
      searchExactAddress: true,
    });

    response.status(200).json({
      venues: venues.map((venue) => ({
        id: String(venue.venueId),
        name: venue.venueName,
        generalArea: venue.generalArea,
        address: venue.address,
        locationLink: venue.locationLink,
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
    });
  },
);

adminVenuesRouter.delete(
  "/:id",
  requireAuth,
  requireRole("administrator"),
  async (request, response) => {
    const id = request.params.id;
    if (typeof id !== "string" || !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
      throw new AppError(400, "VALIDATION_ERROR", "Venue ID must be a positive integer");
    }
    const venueId = Number(id);
    // Atomic condition prevents deleting a venue already referenced by an outing.
    // The database FK protects against a concurrent outing insert after the check.
    const deleted = await prisma.venue.deleteMany({
      where: { venueId, outings: { none: {} } },
    }).catch((error: unknown) => {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "P2003") {
        throw new AppError(409, "VENUE_IN_USE", "Venue is used by an outing");
      }
      throw error;
    });
    if (deleted.count === 0) {
      const exists = await prisma.venue.findUnique({ where: { venueId }, select: { venueId: true } });
      if (!exists) throw new AppError(404, "VENUE_NOT_FOUND", "Venue not found");
      throw new AppError(409, "VENUE_IN_USE", "Venue is used by an outing");
    }
    response.status(204).send();
  },
);
