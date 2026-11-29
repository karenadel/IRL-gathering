import type { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import type {
  CreateOutingInput,
  DiscoveryQuery,
} from "./outings.validation";

const PAGE_SIZE = 20;

export async function discoverOutings(
  auth: AuthContext,
  query: DiscoveryQuery,
) {
  const student = auth.user.student;

  if (!student) {
    throw new AppError(
      403,
      "STUDENT_PROFILE_REQUIRED",
      "Student profile is required",
    );
  }

  const where = {
    status: "open",
    startAt: {
      gt: new Date(),
      ...(query.startDate ? { gte: query.startDate } : {}),
      ...(query.endDate ? { lte: query.endDate } : {}),
    },
    ...(query.interestId !== undefined
      ? { interestId: query.interestId }
      : {}),
    ...(query.maxBudget !== undefined
      ? { budgetPerPerson: { lte: query.maxBudget } }
      : {}),
    ...(query.area
      ? {
          venue: {
            generalArea: {
              contains: query.area,
              mode: "insensitive",
            },
          },
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            {
              title: {
                contains: query.search,
                mode: "insensitive",
              },
            },
            {
              description: {
                contains: query.search,
                mode: "insensitive",
              },
            },
            {
              interest: {
                interestName: {
                  contains: query.search,
                  mode: "insensitive",
                },
              },
            },
            {
              venue: {
                venueName: {
                  contains: query.search,
                  mode: "insensitive",
                },
              },
            },
          ],
        }
      : {}),
    host: {
      user: {
        blocksMade: {
          none: {
            blockedUserId: auth.user.userId,
          },
        },
        blocksReceived: {
          none: {
            blockingUserId: auth.user.userId,
          },
        },
      },
    },
    AND: [
      {
        OR: [{ audienceGender: "all" }, { audienceGender: auth.user.gender }],
      },
      {
        OR: [
          { minAcademicYear: null },
          { minAcademicYear: { lte: student.academicYear } },
        ],
      },
      {
        OR: [
          { maxAcademicYear: null },
          { maxAcademicYear: { gte: student.academicYear } },
        ],
      },
    ],
  } satisfies Prisma.OutingWhereInput;

  // can see only upcoming outings not the past ones
  const [total, outings] = await prisma.$transaction([
    prisma.outing.count({ where }),
    prisma.outing.findMany({
      where,
      orderBy: {
        startAt: "asc",
      },
      skip: (query.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        outingId: true,
        title: true,
        description: true,
        imageUrl: true,
        startAt: true,
        endAt: true,
        budgetPerPerson: true,
        capacity: true,
        audienceGender: true,
        minAcademicYear: true,
        maxAcademicYear: true,
        host: {
          select: {
            user: {
              select: {
                userId: true,
                fullName: true,
              },
            },
          },
        },
        interest: {
          select: {
            interestId: true,
            interestName: true,
            interestCategory: true,
          },
        }, // the detialed information (address and location link) will be shown only after the approval
        venue: {
          select: {
            venueId: true,
            venueName: true,
            generalArea: true,
          },
        }, //check the capacity
        _count: {
          select: {
            participations: {
              where: {
                joinStatus: "approved",
              },
            },
          },
        },
      },
    }),
  ]);

  return {
    outings: outings.map((outing) => ({
      id: String(outing.outingId),
      title: outing.title,
      description: outing.description,
      imageUrl: outing.imageUrl,
      startAt: outing.startAt,
      endAt: outing.endAt,
      budgetPerPerson: outing.budgetPerPerson?.toString() ?? null,
      capacity: outing.capacity,
      approvedParticipants: outing._count.participations,
      availablePlaces: outing.capacity - outing._count.participations,
      audienceGender: outing.audienceGender,
      minAcademicYear: outing.minAcademicYear,
      maxAcademicYear: outing.maxAcademicYear,
      host: {
        id: String(outing.host.user.userId),
        name: outing.host.user.fullName,
      },
      interest: {
        id: String(outing.interest.interestId),
        name: outing.interest.interestName,
        category: outing.interest.interestCategory,
      },
      venue: {
        id: String(outing.venue.venueId),
        name: outing.venue.venueName,
        generalArea: outing.venue.generalArea,
      },
    })),
    pagination: {
      page: query.page,
      pageSize: PAGE_SIZE,
      total,
      totalPages: Math.ceil(total / PAGE_SIZE),
    },
  };
}

export async function createOuting(
  hostStudentId: number,
  input: CreateOutingInput,
) {
  const interest = await prisma.interest.findUnique({
    where: { interestId: input.interestId },
    select: { interestId: true },
  });

  if (!interest) {
    throw new AppError(
      400,
      "UNKNOWN_INTEREST",
      "The selected interest does not exist",
    );
  }

  const venue = await prisma.venue.findUnique({
    where: { venueId: input.venueId },
    select: { venueId: true },
  });

  if (!venue) {
    throw new AppError(
      400,
      "UNKNOWN_VENUE",
      "The selected venue does not exist",
    );
  }

  const outing = await prisma.outing.create({
    data: {
      hostStudentId,
      venueId: input.venueId,
      interestId: input.interestId,
      title: input.title,
      description: input.description,
      imageUrl: input.imageUrl,
      startAt: input.startAt,
      endAt: input.endAt,
      budgetPerPerson: input.budgetPerPerson,
      capacity: input.capacity,
      audienceGender: input.audienceGender,
      minAcademicYear: input.minAcademicYear,
      maxAcademicYear: input.maxAcademicYear,
    },
    select: {
      outingId: true,
      status: true,
    },
  });

  return {
    id: String(outing.outingId),
    status: outing.status,
  };
}
