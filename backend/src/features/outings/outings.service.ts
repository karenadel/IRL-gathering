
import type { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import type {
  CreateOutingInput,
  DiscoveryQuery,
  HostingQuery,
  RecommendationQuery,
  UpdateOutingInput,
} from "./outings.validation";

const PAGE_SIZE = 20;

const outingDetailsSelect = {
  outingId: true,
  hostStudentId: true,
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
  status: true,
  host: {
    select: {
      user: {
        select: {
          userId: true,
          fullName: true,
          profilePhotoUrl: true,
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
  },
  venue: {
    select: {
      venueId: true,
      venueName: true,
      generalArea: true,
      address: true,
      locationLink: true,
    },
  },
  participations: {
    where: {
      joinStatus: "accepted",
    },
    orderBy: {
      requestedAt: "asc",
    },
    select: {
      student: {
        select: {
          user: {
            select: {
              userId: true,
              fullName: true,
              deletedAt: true,
              profilePhotoUrl: true,
            },
          },
        },
      },
    },
  },
  _count: {
    select: {
      participations: {
        where: {
          joinStatus: "accepted",
        },
      },
    },
  },
} satisfies Prisma.OutingSelect;

type OutingDetails = Prisma.OutingGetPayload<{
  select: typeof outingDetailsSelect;
}>;

function outingDetailsDto(
  outing: OutingDetails,
  revealVenue: boolean,
  saves: Array<{ reminderEnabled: boolean }> = [],
  viewerContext?: {
    isHost: boolean;
    myJoinStatus: string | null;
  },
) {
  return {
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
    status: outing.status,
    ...(viewerContext
      ? {
        isHost: viewerContext.isHost,
        myJoinStatus: viewerContext.myJoinStatus,
      }
      : {}),
    host: {
      id: String(outing.host.user.userId),
      name: outing.host.user.fullName,
      ...(outing.host.user.profilePhotoUrl
        ? { profilePhotoUrl: outing.host.user.profilePhotoUrl }
        : {}),
    },
    participants: outing.participations.map((participation) => ({
      id: participation.student.user.deletedAt ? null : String(participation.student.user.userId),
      fullName: participation.student.user.deletedAt ? "Deleted account" : participation.student.user.fullName,
      ...(!participation.student.user.deletedAt && participation.student.user.profilePhotoUrl
        ? { profilePhotoUrl: participation.student.user.profilePhotoUrl }
        : {}),
    })),
    interest: {
      id: String(outing.interest.interestId),
      name: outing.interest.interestName,
      category: outing.interest.interestCategory,
    },
    venue: {
      id: String(outing.venue.venueId),
      name: outing.venue.venueName,
      generalArea: outing.venue.generalArea,
      address: revealVenue ? outing.venue.address : null,
      locationLink: revealVenue ? outing.venue.locationLink : null,
    },
    isSaved: saves.length > 0,
    reminderEnabled: saves[0]?.reminderEnabled ?? false,
  };
}

function discoveryOrderBy(
  sort: DiscoveryQuery["sort"],
): Prisma.OutingOrderByWithRelationInput[] {
  switch (sort) {
    case "latest":
      return [{ createdAt: "desc" }, { outingId: "desc" }];
    case "budget_asc":
      return [
        { budgetPerPerson: { sort: "asc", nulls: "first" } },
        { startAt: "asc" },
        { outingId: "asc" },
      ];
    case "budget_desc":
      return [
        { budgetPerPerson: { sort: "desc", nulls: "last" } },
        { startAt: "asc" },
        { outingId: "asc" },
      ];
    default:
      return [{ startAt: "asc" }, { outingId: "asc" }];
  }
}

export async function listPublicOutings() {
  const outings = await prisma.outing.findMany({
    where: {
      status: "open",
      removedAt: null,
      startAt: { gt: new Date() },
      audienceGender: "all",
      minAcademicYear: null,
      maxAcademicYear: null,
      host: {
        user: {
          deletedAt: null,
          accountState: "active",
        },
      },
    },
    orderBy: [{ startAt: "asc" }, { outingId: "asc" }],
    take: 6,
    select: {
      title: true,
      imageUrl: true,
      startAt: true,
      budgetPerPerson: true,
      capacity: true,
      host: {
        select: {
          user: {
            select: {
              fullName: true,
            },
          },
        },
      },
      interest: {
        select: {
          interestName: true,
          interestCategory: true,
        },
      },
      venue: {
        select: {
          venueName: true,
          generalArea: true,
        },
      },
      _count: {
        select: {
          participations: {
            where: {
              joinStatus: "accepted",
            },
          },
        },
      },
    },
  });

  return {
    outings: outings.map((outing) => ({
      title: outing.title,
      imageUrl: outing.imageUrl,
      startAt: outing.startAt,
      budgetPerPerson: outing.budgetPerPerson?.toString() ?? null,
      availablePlaces: Math.max(
        0,
        outing.capacity - outing._count.participations,
      ),
      host: {
        name: outing.host.user.fullName,
      },
      interest: {
        name: outing.interest.interestName,
        category: outing.interest.interestCategory,
      },
      venue: {
        name: outing.venue.venueName,
        generalArea: outing.venue.generalArea,
      },
    })),
  };
}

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

  let availableOutingIds: number[] | undefined;
  if (query.availableOnly) {
    const rows = await prisma.$queryRaw<Array<{ outingId: number }>>`
      SELECT o."outingId"
      FROM "Outing" o
      WHERE o."status" = 'open'
        AND o."startAt" > NOW()
        AND (
          SELECT COUNT(*)
          FROM "Participation" p
          WHERE p."outingId" = o."outingId"
            AND p."joinStatus" = 'accepted'
        ) < o."capacity"
    `;
    availableOutingIds = rows.map((row) => row.outingId);

    if (availableOutingIds.length === 0) {
      return {
        outings: [],
        pagination: {
          page: query.page,
          pageSize: PAGE_SIZE,
          total: 0,
          totalPages: 0,
        },
      };
    }
  }

  const budgetConditions: Prisma.OutingWhereInput[] = [];
  if (query.freeOnly) {
    budgetConditions.push({
      OR: [{ budgetPerPerson: null }, { budgetPerPerson: { lte: 0 } }],
    });
  } else {
    if (query.minBudget !== undefined && query.minBudget > 0) {
      budgetConditions.push({
        budgetPerPerson: {
          gte: query.minBudget,
          ...(query.maxBudget !== undefined ? { lte: query.maxBudget } : {}),
        },
      });
    } else if (query.maxBudget !== undefined) {
      budgetConditions.push({
        OR: [
          { budgetPerPerson: null },
          { budgetPerPerson: { lte: query.maxBudget } },
        ],
      });
    }
  }

  const where = {
    status: "open",
    removedAt: null,
    ...(availableOutingIds !== undefined
      ? { outingId: { in: availableOutingIds } }
      : {}),
    startAt: {
      gt: new Date(),
      ...(query.startDate ? { gte: query.startDate } : {}),
      ...(query.endDate ? { lte: query.endDate } : {}),
    },
    ...(query.interestId !== undefined ? { interestId: query.interestId } : {}),
    ...(query.category
      ? {
        interest: {
          interestCategory: {
            equals: query.category,
            mode: "insensitive",
          },
        },
      }
      : {}),
    ...(query.venueId !== undefined ? { venueId: query.venueId } : {}),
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
            interest: {
              interestCategory: {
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
        deletedAt: null,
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
      ...budgetConditions,
      ...(query.audience ? [{ audienceGender: query.audience }] : []),
      {
        OR: [{ hostStudentId: auth.user.userId }, { audienceGender: "all" }, { audienceGender: auth.user.gender }],
      },
      {
        OR: [
          { hostStudentId: auth.user.userId },
          { minAcademicYear: null },
          { minAcademicYear: { lte: student.academicYear } },
        ],
      },
      {
        OR: [
          { hostStudentId: auth.user.userId },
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
      orderBy: discoveryOrderBy(query.sort),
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
                joinStatus: "accepted",
              },
            },
          },
        },
        saves: {
          where: { studentId: auth.user.userId },
          select: { reminderEnabled: true },
          take: 1,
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
      isSaved: outing.saves.length > 0,
      reminderEnabled: outing.saves[0]?.reminderEnabled ?? false,
    })),
    pagination: {
      page: query.page,
      pageSize: PAGE_SIZE,
      total,
      totalPages: Math.ceil(total / PAGE_SIZE),
    },
  };
}

export async function recommendOutings(
  auth: AuthContext,
  query: RecommendationQuery,
) {
  const student = auth.user.student;

  if (!student) {
    throw new AppError(
      403,
      "STUDENT_PROFILE_REQUIRED",
      "Student profile is required",
    );
  }

  const selectedInterests = await prisma.studentInterest.findMany({
    where: {
      studentId: auth.user.userId,
    },
    select: {
      interestId: true,
    },
  });

  const where = {
    status: "open",
    removedAt: null,
    startAt: {
      gt: new Date(),
    },
    OR: [{ hostStudentId: auth.user.userId }, { interestId: { in: selectedInterests.map(interest => interest.interestId) } }],
    host: {
      user: {
        deletedAt: null,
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
      ...(student.budgetPreference !== null ? [{ OR: [{ hostStudentId: auth.user.userId }, { budgetPerPerson: null }, { budgetPerPerson: { lte: student.budgetPreference } }] }] : []),
      {
        OR: [{ hostStudentId: auth.user.userId }, { audienceGender: "all" }, { audienceGender: auth.user.gender }],
      },
      {
        OR: [
          { hostStudentId: auth.user.userId },
          { minAcademicYear: null },
          { minAcademicYear: { lte: student.academicYear } },
        ],
      },
      {
        OR: [
          { hostStudentId: auth.user.userId },
          { maxAcademicYear: null },
          { maxAcademicYear: { gte: student.academicYear } },
        ],
      },
    ],
  } satisfies Prisma.OutingWhereInput;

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
        },
        venue: {
          select: {
            venueId: true,
            venueName: true,
            generalArea: true,
          },
        },
        _count: {
          select: {
            participations: {
              where: {
                joinStatus: "accepted",
              },
            },
          },
        },
        saves: {
          where: { studentId: auth.user.userId },
          select: { reminderEnabled: true },
          take: 1,
        },
      },
    }),
  ]);

  return {
    recommendations: outings.map((outing) => ({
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
      isSaved: outing.saves.length > 0,
      reminderEnabled: outing.saves[0]?.reminderEnabled ?? false,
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
    select: { interestId: true, isActive: true },
  });

  if (!interest) {
    throw new AppError(
      400,
      "UNKNOWN_INTEREST",
      "The selected interest does not exist",
    );
  }
  if (!interest.isActive) throw new AppError(409, "INTEREST_UNAVAILABLE", "Interest is inactive");

  const venue = await prisma.venue.findUnique({
    where: { venueId: input.venueId },
    select: { venueId: true, isActive: true },
  });

  if (!venue) {
    throw new AppError(
      400,
      "UNKNOWN_VENUE",
      "The selected venue does not exist",
    );
  }
  if (!venue.isActive) throw new AppError(409, "VENUE_UNAVAILABLE", "Venue is inactive");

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

// Reuse one predicate for direct detail and saved/history cards so a bookmark
// cannot bypass deleted-host, blocking or audience restrictions.
export function visibleOutingWhere(auth: AuthContext): Prisma.OutingWhereInput {
  const student = auth.user.student;

  if (!student) {
    throw new AppError(
      403,
      "STUDENT_PROFILE_REQUIRED",
      "Student profile is required",
    );
  }

  return {
    host: { user: { deletedAt: null } },
    OR: [
      { hostStudentId: auth.user.userId },
      {
        hostStudentId: { not: auth.user.userId },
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
            OR: [
              { audienceGender: "all" },
              { audienceGender: auth.user.gender },
            ],
          },
          {
            OR: [
              { hostStudentId: auth.user.userId },
              { minAcademicYear: null },
              { minAcademicYear: { lte: student.academicYear } },
            ],
          },
          {
            OR: [
              { hostStudentId: auth.user.userId },
              { maxAcademicYear: null },
              { maxAcademicYear: { gte: student.academicYear } },
            ],
          },
        ],
      },
    ],
  };
}

export async function getOutingDetails(auth: AuthContext, outingId: number) {
  const outing = await prisma.outing.findFirst({
    where: {
      outingId,
      ...visibleOutingWhere(auth),
    },
    select: {
      ...outingDetailsSelect,
      saves: {
        where: { studentId: auth.user.userId },
        select: { reminderEnabled: true },
        take: 1,
      },
    },
  });

  if (!outing) {
    throw new AppError(404, "OUTING_NOT_FOUND", "Outing does not exist");
  }

  const isHost = outing.hostStudentId === auth.user.userId;
  let isApprovedParticipant = false;
  let myJoinStatus: string | null = null;

  if (!isHost) {
    const participation = await prisma.participation.findUnique({
      where: {
        studentId_outingId: {
          studentId: auth.user.userId,
          outingId,
        },
      },
      select: {
        joinStatus: true,
      },
    });
    myJoinStatus = participation?.joinStatus ?? null;
    isApprovedParticipant = myJoinStatus === "accepted";
  }

  return outingDetailsDto(
    outing,
    isHost || isApprovedParticipant,
    outing.saves,
    { isHost, myJoinStatus },
  );
}

export async function getHostedOutings(
  hostStudentId: number,
  query: HostingQuery,
) {
  const now = new Date();
  const where = {
    hostStudentId,
    ...(query.scope === "upcoming"
      ? { status: "open", startAt: { gt: now } }
      : query.scope === "completed"
        ? { status: "completed" }
        : query.scope === "cancelled"
          ? { status: "cancelled" }
          : {}),
  } satisfies Prisma.OutingWhereInput;

  const [totalItems, outings] = await prisma.$transaction([
    prisma.outing.count({ where }),
    prisma.outing.findMany({
      where,
      orderBy:
        query.scope === "completed" ? { endAt: "desc" } : { startAt: "asc" },
      skip: (query.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        ...outingDetailsSelect,
        saves: {
          where: { studentId: hostStudentId },
          select: { reminderEnabled: true },
          take: 1,
        },
      },
    }),
  ]);

  const pendingCounts = await prisma.participation.groupBy({
    by: ["outingId"],
    where: {
      outingId: { in: outings.map((outing) => outing.outingId) },
      joinStatus: "pending",
    },
    _count: { _all: true },
  });
  const pendingByOuting = new Map(
    pendingCounts.map((row) => [row.outingId, row._count._all]),
  );

  return {
    outings: outings.map((outing) => ({
      ...outingDetailsDto(outing, true, outing.saves),
      pendingRequests: pendingByOuting.get(outing.outingId) ?? 0,
    })),
    pagination: {
      page: query.page,
      pageSize: PAGE_SIZE,
      totalItems,
      totalPages: Math.ceil(totalItems / PAGE_SIZE),
    },
  };
}

async function managedOutingFrom(outingId: number, hostStudentId: number) {
  const outing = await prisma.outing.findUnique({
    where: {
      outingId,
    },
    select: {
      outingId: true,
      hostStudentId: true,
      interestId: true,
      venueId: true,
      status: true,
      startAt: true,
      endAt: true,
      minAcademicYear: true,
      maxAcademicYear: true,
      _count: {
        select: {
          participations: {
            where: {
              joinStatus: "accepted",
            },
          },
        },
      },
    },
  });

  if (!outing) {
    throw new AppError(404, "OUTING_NOT_FOUND", "Outing does not exist");
  }

  if (outing.hostStudentId !== hostStudentId) {
    throw new AppError(
      403,
      "OUTING_FORBIDDEN",
      "Only the outing host can manage this outing",
    );
  }

  return outing;
}

function requireOpenOuting(status: string): void {
  if (status !== "open") {
    throw new AppError(409, "OUTING_STATE_CONFLICT", "The outing must be open");
  }
}

export async function updateOuting(
  outingId: number,
  hostStudentId: number,
  input: UpdateOutingInput,
) {
  const outing = await managedOutingFrom(outingId, hostStudentId);
  requireOpenOuting(outing.status);

  const now = new Date();
  if (outing.startAt <= now) {
    throw new AppError(
      409,
      "OUTING_TIME_CONFLICT",
      "An outing cannot be updated after it starts",
    );
  }

  const startAt = input.startAt ?? outing.startAt;
  const endAt = input.endAt ?? outing.endAt;
  if (startAt <= now) {
    throw new AppError(
      409,
      "OUTING_TIME_CONFLICT",
      "The outing must start in the future",
    );
  }
  if (endAt <= startAt) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "End time must be after start time",
    );
  }

  const minAcademicYear =
    input.minAcademicYear === undefined
      ? outing.minAcademicYear
      : input.minAcademicYear;
  const maxAcademicYear =
    input.maxAcademicYear === undefined
      ? outing.maxAcademicYear
      : input.maxAcademicYear;

  if ((minAcademicYear === null) !== (maxAcademicYear === null)) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Both minimum and maximum academic years are required",
    );
  }
  if (
    minAcademicYear !== null &&
    maxAcademicYear !== null &&
    minAcademicYear > maxAcademicYear
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Minimum academic year cannot exceed maximum academic year",
    );
  }

  if (
    input.capacity !== undefined &&
    input.capacity < outing._count.participations
  ) {
    throw new AppError(
      409,
      "OUTING_CAPACITY_CONFLICT",
      "Capacity cannot be lower than the accepted participant count",
    );
  }

  if (input.interestId !== undefined) {
    const interest = await prisma.interest.findUnique({
      where: { interestId: input.interestId },
      select: { interestId: true, isActive: true },
    });
    if (!interest) {
      throw new AppError(
        400,
        "UNKNOWN_INTEREST",
        "The selected interest does not exist",
      );
    }
    if (!interest.isActive && input.interestId !== outing.interestId) {
      throw new AppError(409, "INTEREST_UNAVAILABLE", "Interest is inactive");
    }
  }

  if (input.venueId !== undefined) {
    const venue = await prisma.venue.findUnique({
      where: { venueId: input.venueId },
      select: { venueId: true, isActive: true },
    });
    if (!venue) {
      throw new AppError(
        400,
        "UNKNOWN_VENUE",
        "The selected venue does not exist",
      );
    }
    if (!venue.isActive && input.venueId !== outing.venueId) {
      throw new AppError(409, "VENUE_UNAVAILABLE", "Venue is inactive");
    }
  }

  const data: Prisma.OutingUncheckedUpdateInput = {};
  if (input.title !== undefined) data.title = input.title;
  if (input.description !== undefined) data.description = input.description;
  if (input.imageUrl !== undefined) data.imageUrl = input.imageUrl;
  if (input.interestId !== undefined) data.interestId = input.interestId;
  if (input.venueId !== undefined) data.venueId = input.venueId;
  if (input.startAt !== undefined) data.startAt = input.startAt;
  if (input.endAt !== undefined) data.endAt = input.endAt;
  if (input.budgetPerPerson !== undefined) {
    data.budgetPerPerson = input.budgetPerPerson;
  }
  if (input.capacity !== undefined) data.capacity = input.capacity;
  if (input.audienceGender !== undefined) {
    data.audienceGender = input.audienceGender;
  }
  if (input.minAcademicYear !== undefined) {
    data.minAcademicYear = input.minAcademicYear;
  }
  if (input.maxAcademicYear !== undefined) {
    data.maxAcademicYear = input.maxAcademicYear;
  }

  const startTimeChanged =
    input.startAt !== undefined &&
    input.startAt.getTime() !== outing.startAt.getTime();
  const [updated] = await prisma.$transaction([
    prisma.outing.update({
      where: { outingId },
      data,
      select: { outingId: true, status: true },
    }),
    ...(startTimeChanged
      ? [
        prisma.savedOuting.updateMany({
          where: { outingId },
          data: { reminderSentAt: null },
        }),
      ]
      : []),
  ]);

  return {
    id: String(updated.outingId),
    status: updated.status,
  };
}

export async function cancelOuting(outingId: number, hostStudentId: number) {
  const outing = await managedOutingFrom(outingId, hostStudentId);
  requireOpenOuting(outing.status);

  if (outing.startAt <= new Date()) {
    throw new AppError(
      409,
      "OUTING_TIME_CONFLICT",
      "An outing cannot be cancelled after it starts",
    );
  }

  const [cancelled] = await prisma.$transaction([
    prisma.outing.update({
      where: { outingId },
      data: { status: "cancelled" },
      select: { outingId: true, status: true },
    }),
    prisma.savedOuting.updateMany({
      where: { outingId, reminderEnabled: true },
      data: { reminderEnabled: false },
    }),
    prisma.carpoolRequest.updateMany({
      where: {
        requestStatus: { in: ["pending", "accepted"] },
        ride: { outingId },
      },
      data: {
        requestStatus: "cancelled",
        passengerContactConsent: false,
        driverContactConsent: false,
      },
    }),
    prisma.carpoolRide.updateMany({
      where: { outingId, rideStatus: { not: "cancelled" } },
      data: { rideStatus: "cancelled" },
    }),
  ]);

  return {
    id: String(cancelled.outingId),
    status: cancelled.status,
  };
}

export async function completeOuting(outingId: number, hostStudentId: number) {
  const outing = await managedOutingFrom(outingId, hostStudentId);
  requireOpenOuting(outing.status);

  if (outing.endAt >= new Date()) {
    throw new AppError(
      409,
      "OUTING_TIME_CONFLICT",
      "An outing can only be completed after it ends",
    );
  }

  const [completed] = await prisma.$transaction([
    prisma.outing.update({
      where: {
        outingId,
      },
      data: {
        status: "completed",
      },
      select: {
        outingId: true,
        status: true,
      },
    }),
    prisma.participation.updateMany({
      where: {
        outingId,
        joinStatus: "pending",
      },
      data: {
        joinStatus: "rejected",
      },
    }),
  ]);

  return {
    id: String(completed.outingId),
    status: completed.status,
  };
}
