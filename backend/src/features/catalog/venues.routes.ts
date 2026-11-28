import { Router } from "express";
import type { AuthContext } from "../auth/middleware";
import {
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from "../auth/middleware";
import { createVenue, getVenues } from "./venues.service";

export const venuesRouter = Router();

/**
 * Venue Flow:
 * 1. The student searches for a venue while creating an outing.
 * 2. Display venues that match the entered name, area, or address.
 * 3. The student selects an existing venue from the results.
 * 4. If no suitable venue exists, the student can choose "Add a new venue".
 * 5. The student enters the venue name, area, address, and optional location link.
 * 6. Create the new venue and return its ID.
 * 7. Select the newly created venue automatically.
 * 8. Continue creating the outing using the selected venue ID.
 */

// student can search for venues it'll get matched partially and case insensitive during creating an outing.

venuesRouter.get(
  "/",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const venues = await getVenues(request.query.search);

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

venuesRouter.post(
  "/",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const body = request.body as Record<string, unknown> | undefined;

    const venue = await createVenue(body, {
      studentId: auth.user.userId,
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
