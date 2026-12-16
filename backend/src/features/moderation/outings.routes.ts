import { Router } from "express";
import type { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import {
  requireApprovedModerator,
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from "../auth/middleware";
import {
  MODERATION_PAGE_SIZE,
  moderationChoice,
  moderationDate,
  moderationId,
  moderationOptionalId,
  moderationPage,
  moderationSearch,
  rejectUnknownQuery,
} from "./content-validation";

export const moderatorOutingsRouter = Router();

moderatorOutingsRouter.use(
  requireAuth,
  requireRole("moderator"),
  requireApprovedModerator,
  requireVerifiedEmail,
);

function outingState(outing: { removedAt: Date | null; status: string }) {
  return outing.removedAt ? "removed" : outing.status;
}

moderatorOutingsRouter.get("/", async (request, response) => {
  rejectUnknownQuery(request.query, [
    "status",
    "search",
    "venueId",
    "interestId",
    "from",
    "to",
    "page",
  ]);
  const status = moderationChoice(
    request.query.status,
    "status",
    ["open", "cancelled", "completed", "removed", "all"] as const,
    "all",
  );
  const search = moderationSearch(request.query.search);
  const venueId = moderationOptionalId(request.query.venueId, "venueId");
  const interestId = moderationOptionalId(
    request.query.interestId,
    "interestId",
  );
  const from = moderationDate(request.query.from, "from");
  const to = moderationDate(request.query.to, "to");
  if (from && to && from > to) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "from cannot be later than to",
    );
  }
  const page = moderationPage(request.query.page);

  const where = {
    ...(status === "removed"
      ? { removedAt: { not: null } }
      : status === "all"
        ? {}
        : { removedAt: null, status }),
    ...(venueId ? { venueId } : {}),
    ...(interestId ? { interestId } : {}),
    ...(from || to
      ? {
          startAt: {
            ...(from ? { gte: from } : {}),
            ...(to ? { lte: to } : {}),
          },
        }
      : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: "insensitive" as const } },
            { description: { contains: search, mode: "insensitive" as const } },
            {
              host: {
                user: {
                  fullName: { contains: search, mode: "insensitive" as const },
                },
              },
            },
            {
              venue: {
                venueName: { contains: search, mode: "insensitive" as const },
              },
            },
            {
              interest: {
                interestName: { contains: search, mode: "insensitive" as const },
              },
            },
          ],
        }
      : {}),
  } satisfies Prisma.OutingWhereInput;

  const [outings, total] = await prisma.$transaction([
    prisma.outing.findMany({
      where,
      orderBy: [{ startAt: "desc" }, { outingId: "desc" }],
      skip: (page - 1) * MODERATION_PAGE_SIZE,
      take: MODERATION_PAGE_SIZE,
      select: {
        outingId: true,
        title: true,
        status: true,
        startAt: true,
        endAt: true,
        capacity: true,
        createdAt: true,
        removedAt: true,
        removedByUserId: true,
        host: {
          select: {
            user: { select: { userId: true, fullName: true } },
          },
        },
        venue: { select: { venueId: true, venueName: true } },
        interest: { select: { interestId: true, interestName: true } },
        _count: {
          select: {
            participations: { where: { joinStatus: "accepted" } },
          },
        },
      },
    }),
    prisma.outing.count({ where }),
  ]);

  response.status(200).json({
    outings: outings.map((outing) => ({
      id: String(outing.outingId),
      title: outing.title,
      status: outing.status,
      state: outingState(outing),
      startAt: outing.startAt,
      endAt: outing.endAt,
      capacity: outing.capacity,
      participantCount: outing._count.participations,
      createdAt: outing.createdAt,
      removed: outing.removedAt !== null,
      removedAt: outing.removedAt,
      removedByUserId:
        outing.removedByUserId === null
          ? null
          : String(outing.removedByUserId),
      host: {
        id: String(outing.host.user.userId),
        fullName: outing.host.user.fullName,
      },
      venue: {
        id: String(outing.venue.venueId),
        name: outing.venue.venueName,
      },
      interest: {
        id: String(outing.interest.interestId),
        name: outing.interest.interestName,
      },
    })),
    page,
    pageSize: MODERATION_PAGE_SIZE,
    total,
    hasMore: page * MODERATION_PAGE_SIZE < total,
  });
});

moderatorOutingsRouter.get("/:outingId", async (request, response) => {
  const outingId = moderationId(request.params.outingId, "outingId");
  const outing = await prisma.outing.findUnique({
    where: { outingId },
    select: {
      outingId: true,
      title: true,
      description: true,
      imageUrl: true,
      status: true,
      startAt: true,
      endAt: true,
      budgetPerPerson: true,
      capacity: true,
      audienceGender: true,
      minAcademicYear: true,
      maxAcademicYear: true,
      createdAt: true,
      updatedAt: true,
      removedAt: true,
      removedByUserId: true,
      removalReason: true,
      host: {
        select: {
          user: {
            select: {
              userId: true,
              fullName: true,
              email: true,
              accountState: true,
            },
          },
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
      interest: {
        select: {
          interestId: true,
          interestName: true,
          interestCategory: true,
        },
      },
      removedBy: { select: { userId: true, fullName: true } },
      _count: {
        select: {
          participations: { where: { joinStatus: "accepted" } },
          reports: true,
        },
      },
    },
  });
  if (!outing) {
    throw new AppError(404, "OUTING_NOT_FOUND", "Outing does not exist");
  }

  response.status(200).json({
    outing: {
      id: String(outing.outingId),
      title: outing.title,
      status: outing.status,
      state: outingState(outing),
      startAt: outing.startAt,
      endAt: outing.endAt,
      capacity: outing.capacity,
      participantCount: outing._count.participations,
      createdAt: outing.createdAt,
      removed: outing.removedAt !== null,
      removedAt: outing.removedAt,
      removedByUserId:
        outing.removedByUserId === null
          ? null
          : String(outing.removedByUserId),
      host: {
        id: String(outing.host.user.userId),
        fullName: outing.host.user.fullName,
        email: outing.host.user.email,
        accountState: outing.host.user.accountState,
      },
      venue: {
        id: String(outing.venue.venueId),
        name: outing.venue.venueName,
        generalArea: outing.venue.generalArea,
        address: outing.venue.address,
        locationLink: outing.venue.locationLink,
      },
      interest: {
        id: String(outing.interest.interestId),
        name: outing.interest.interestName,
        category: outing.interest.interestCategory,
      },
      description: outing.description,
      imageUrl: outing.imageUrl,
      budgetPerPerson:
        outing.budgetPerPerson === null
          ? null
          : Number(outing.budgetPerPerson),
      audienceGender: outing.audienceGender,
      minAcademicYear: outing.minAcademicYear,
      maxAcademicYear: outing.maxAcademicYear,
      updatedAt: outing.updatedAt,
      removalReason: outing.removalReason,
      removedBy: outing.removedBy
        ? {
            id: String(outing.removedBy.userId),
            fullName: outing.removedBy.fullName,
          }
        : null,
      reportCount: outing._count.reports,
    },
  });
});

moderatorOutingsRouter.post("/:outingId/remove", async (request, response) => {
  const auth = request.auth as AuthContext;
  const outingId = moderationId(request.params.outingId, "outingId");
  const body = request.body as Record<string, unknown> | undefined;
  if (
    !body ||
    Object.keys(body).some((key) => key !== "reason") ||
    typeof body.reason !== "string" ||
    body.reason.trim().length < 1 ||
    body.reason.trim().length > 2000
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "reason is required and must be at most 2000 characters",
    );
  }
  const reason = body.reason.trim();

  await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ outingId: number }>>`
      SELECT "outingId" FROM "Outing"
      WHERE "outingId" = ${outingId}
      FOR UPDATE
    `;
    if (locked.length !== 1) {
      throw new AppError(404, "OUTING_NOT_FOUND", "Outing does not exist");
    }
    const outing = await tx.outing.findUniqueOrThrow({
      where: { outingId },
      select: { startAt: true, removedAt: true },
    });
    if (outing.startAt <= new Date()) {
      throw new AppError(
        409,
        "OUTING_TIME_CONFLICT",
        "Only outings that have not started can be removed",
      );
    }
    if (outing.removedAt) {
      throw new AppError(
        409,
        "OUTING_ALREADY_REMOVED",
        "Outing is already removed",
      );
    }
    await tx.outing.update({
      where: { outingId },
      data: {
        removedByUserId: auth.user.userId,
        removedAt: new Date(),
        removalReason: reason,
      },
    });
  });

  response.status(204).send();
});

moderatorOutingsRouter.post("/:outingId/restore", async (request, response) => {
  const outingId = moderationId(request.params.outingId, "outingId");
  await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ outingId: number }>>`
      SELECT "outingId" FROM "Outing"
      WHERE "outingId" = ${outingId}
      FOR UPDATE
    `;
    if (locked.length !== 1) {
      throw new AppError(404, "OUTING_NOT_FOUND", "Outing does not exist");
    }
    const outing = await tx.outing.findUniqueOrThrow({
      where: { outingId },
      select: { startAt: true, removedAt: true },
    });
    if (!outing.removedAt) {
      throw new AppError(
        409,
        "OUTING_NOT_REMOVED",
        "Outing is not removed",
      );
    }
    if (outing.startAt <= new Date()) {
      throw new AppError(
        409,
        "OUTING_TIME_CONFLICT",
        "Only outings that have not started can be restored",
      );
    }
    await tx.outing.update({
      where: { outingId },
      data: {
        removedByUserId: null,
        removedAt: null,
        removalReason: null,
      },
    });
  });

  response.status(204).send();
});
