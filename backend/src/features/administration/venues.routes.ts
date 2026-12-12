import { Router } from "express";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireRole } from "../auth/middleware";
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
