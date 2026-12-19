import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import { optionalString, requiredString } from "../auth/validation";

type VenueCreator = {
  studentId?: number;
  adminId?: number;
};

type VenueSearchOptions = {
  searchExactAddress?: boolean;
  includeInactive?: boolean;
};

// Student searches use only public venue fields. Administrators may also
// search the exact address while managing the catalog.
export async function getVenues(
  rawSearch: unknown,
  options: VenueSearchOptions = {},
) {
  if (rawSearch !== undefined && typeof rawSearch !== "string") {
    throw new AppError(400, "INVALID_SEARCH", "Search must be a string");
  }

  const search = rawSearch?.trim() ?? "";

  if (search.length > 150) {
    throw new AppError(
      400,
      "INVALID_SEARCH",
      "Search cannot exceed 150 characters",
    );
  }

  return prisma.venue.findMany({
    where: {
      ...(options.includeInactive ? {} : { isActive: true }),
      ...(search ? {
          OR: [
            {
              venueName: {
                contains: search,
                mode: "insensitive",
              },
            },
            {
              generalArea: {
                contains: search,
                mode: "insensitive",
              },
            },
            ...(options.searchExactAddress
              ? [
                  {
                    address: {
                      contains: search,
                      mode: "insensitive" as const,
                    },
                  },
                ]
              : []),
          ],
        } : {}),
    },

    orderBy: {
      venueName: "asc",
    },

    select: {
      venueId: true,
      venueName: true,
      generalArea: true,
      // Kept internal because the administrator catalog needs these fields.
      // The verified-student route deliberately omits them from its response.
      address: true,
      locationLink: true,
      isActive: true,
    },
  });
}
/**
 * Flow:
 * 1. The student enters the new venue details.
 * 2. Validate the name, area, address, and location link.
 * 3. Prevent creating the same venue with the same address twice.
 * 4. Create the venue and store the student who added it.
 * 5. Return the new venue ID so the frontend can select it.
 */

function venueInputFrom(body: Record<string, unknown> | undefined) {
  const name = requiredString(body?.name, "name", 150);
  const generalArea = optionalString(body?.generalArea, "generalArea", 150);
  const address = requiredString(body?.address, "address", 500);
  const locationLink = optionalString(body?.locationLink, "locationLink", 2048);

  if (locationLink) {
    let validLocationLink = false;

    try {
      const url = new URL(locationLink);
      validLocationLink = url.protocol === "http:" || url.protocol === "https:";
    } catch {
      validLocationLink = false;
    }

    if (!validLocationLink) {
      throw new AppError(
        400,
        "INVALID_LOCATION_LINK",
        "Location link must be a valid HTTP or HTTPS URL",
      );
    }
  }

  return { name, generalArea, address, locationLink };
}

async function assertVenueUnique(
  name: string,
  address: string,
  excludeVenueId?: number,
): Promise<void> {
  const existingVenue = await prisma.venue.findFirst({
    where: {
      ...(excludeVenueId === undefined ? {} : { venueId: { not: excludeVenueId } }),
      venueName: {
        equals: name,
        mode: "insensitive",
      },
      address: {
        equals: address,
        mode: "insensitive",
      },
    },
    select: {
      venueId: true,
    },
  });

  if (existingVenue) {
    throw new AppError(
      409,
      "VENUE_ALREADY_EXISTS",
      "A venue with this name and address already exists",
    );
  }
}

export async function createVenue(
  body: Record<string, unknown> | undefined,
  creator: VenueCreator,
) {
  const { name, generalArea, address, locationLink } = venueInputFrom(body);
  await assertVenueUnique(name, address);

  return prisma.venue.create({
    data: {
      venueName: name,
      generalArea,
      address,
      locationLink,
      createdByStudentId: creator.studentId ?? null,
      createdByAdminId: creator.adminId ?? null,
      // New venues share one creation date regardless of creator; older
      // admin venues with unknown dates are not backfilled by the migration.
      createdAt: new Date(),
    },
    select: {
      venueId: true,
      venueName: true,
      generalArea: true,
      address: true,
      locationLink: true,
      isActive: true,
    },
  });
}

export async function updateVenue(
  venueId: number,
  body: Record<string, unknown> | undefined,
) {
  const existing = await prisma.venue.findUnique({
    where: { venueId },
    select: { venueId: true },
  });
  if (!existing) {
    throw new AppError(404, "VENUE_NOT_FOUND", "Venue not found");
  }
  const { name, generalArea, address, locationLink } = venueInputFrom(body);
  await assertVenueUnique(name, address, venueId);

  return prisma.venue.update({
    where: { venueId },
    data: {
      venueName: name,
      generalArea,
      address,
      locationLink,
    },
    select: {
      venueId: true,
      venueName: true,
      generalArea: true,
      address: true,
      locationLink: true,
      createdAt: true,
      isActive: true,
    },
  }).catch((error: unknown) => {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      throw new AppError(404, "VENUE_NOT_FOUND", "Venue not found");
    }
    throw error;
  });
}

export async function deleteVenue(venueId: number): Promise<void> {
  const venue = await prisma.venue.findUnique({
    where: { venueId },
    select: { venueId: true, _count: { select: { outings: true } } },
  });
  if (!venue) {
    throw new AppError(404, "VENUE_NOT_FOUND", "Venue not found");
  }
  if (venue._count.outings > 0) {
    throw new AppError(
      409,
      "VENUE_IN_USE",
      "This venue is used by outings; deactivate it instead",
    );
  }
  await prisma.venue.delete({ where: { venueId } }).catch((error: unknown) => {
    if (typeof error === "object" && error !== null && "code" in error) {
      if (error.code === "P2025") throw new AppError(404, "VENUE_NOT_FOUND", "Venue not found");
      if (error.code === "P2003") {
        throw new AppError(
          409,
          "VENUE_IN_USE",
          "This venue is used by outings; deactivate it instead",
        );
      }
    }
    throw error;
  });
}
