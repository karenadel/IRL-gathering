import { Router } from "express";
import type { AuthContext } from "../auth/middleware";
import {
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from "../auth/middleware";
import { createVenue, getVenues, getEditableVenue, updateStudentVenue } from "./venues.service";
import { AppError } from "../../shared/errors";

export const venuesRouter = Router();

/**
 * Venue Flow:
 * 1. The student searches for a venue while creating an outing.
 * 2. Display venues that match the entered name or general area.
 * 3. The student selects an existing venue from the results.
 * 4. If no suitable venue exists, the student can choose "Add a new venue".
 * 5. The student enters the venue name, area, address, and optional location link.
 * 6. Create the new venue and return its ID.
 * 7. Select the newly created venue automatically.
 * 8. Continue creating the outing using the selected venue ID.
 */

// Student venue discovery exposes only public selection fields. Exact venue
// details remain available through outing details to the host and accepted
// participants.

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
        canEdit: venue.createdByStudentId === request.auth!.user.userId && venue._count.outings === 0,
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
      canEdit: true,
    });
  },
);

function venueIdFrom(raw: unknown): number {
  if (typeof raw !== "string" || !/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(Number(raw))) {
    throw new AppError(400, "INVALID_VENUE_ID", "Invalid venue ID");
  }
  return Number(raw);
}

function editableResponse(venue: Awaited<ReturnType<typeof getEditableVenue>>) {
  return { id: String(venue.venueId), name: venue.venueName, generalArea: venue.generalArea,
    address: venue.address, locationLink: venue.locationLink, canEdit: true };
}

venuesRouter.get("/:venueId", requireAuth, requireRole("student"), requireVerifiedEmail,
  async (request, response) => {
    const venue = await getEditableVenue(venueIdFrom(request.params.venueId), request.auth!.user.userId);
    response.json(editableResponse(venue));
  });

venuesRouter.patch("/:venueId", requireAuth, requireRole("student"), requireVerifiedEmail,
  async (request, response) => {
    const venue = await updateStudentVenue(venueIdFrom(request.params.venueId), request.auth!.user.userId, request.body);
    response.json({ id: String(venue.venueId), name: venue.venueName, generalArea: venue.generalArea,
      address: venue.address, locationLink: venue.locationLink, canEdit: true });
  });
