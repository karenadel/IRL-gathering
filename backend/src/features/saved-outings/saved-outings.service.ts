import type { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../config/prisma";
import { rethrowCourseProcedureError } from "../../shared/course-procedure-errors";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import { getOutingDetails, visibleOutingWhere } from "../outings/outings.service";
import type {
  HistoryQuery,
  ParticipatingQuery,
  SavedQuery,
} from "./saved-outings.validation";

const PAGE_SIZE = 20;

const cardSelect = {
  outingId: true,
  title: true,
  description: true,
  imageUrl: true,
  startAt: true,
  endAt: true,
  budgetPerPerson: true,
  capacity: true,
  status: true,
  hostStudentId: true,
  host: {
    select: { user: { select: { userId: true, fullName: true } } },
  },
  interest: {
    select: {
      interestId: true,
      interestName: true,
      interestCategory: true,
    },
  },
  venue: {
    select: { venueId: true, venueName: true, generalArea: true },
  },
  _count: {
    select: {
      participations: { where: { joinStatus: "accepted" } },
    },
  },
} satisfies Prisma.OutingSelect;

type CardOuting = Prisma.OutingGetPayload<{ select: typeof cardSelect }>;

function savedState(
  saves: Array<{ reminderEnabled: boolean; reminderSentAt?: Date | null }>,
) {
  return {
    isSaved: saves.length > 0,
    reminderEnabled: saves[0]?.reminderEnabled ?? false,
    reminderSentAt: saves[0]?.reminderSentAt ?? null,
  };
}

function cardDto(
  outing: CardOuting,
  saves: Array<{ reminderEnabled: boolean; reminderSentAt?: Date | null }>,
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
    status: outing.status,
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
    ...savedState(saves),
  };
}

function pagination(page: number, totalItems: number) {
  return {
    page,
    pageSize: PAGE_SIZE,
    totalItems,
    totalPages: Math.ceil(totalItems / PAGE_SIZE),
  };
}

export async function saveOuting(auth: AuthContext, outingId: number) {
  // Even an existing bookmark must not acknowledge a newly hidden outing.
  const outing = await getOutingDetails(auth, outingId);
  const existing = await prisma.savedOuting.findUnique({
    where: {
      studentId_outingId: { studentId: auth.user.userId, outingId },
    },
    select: { reminderEnabled: true },
  });
  if (existing) {
    return { outingId: String(outingId), saved: true, ...existing };
  }

  if (outing.status === "cancelled") {
    throw new AppError(
      409,
      "OUTING_STATE_CONFLICT",
      "A cancelled outing cannot be saved",
    );
  }

  try {
    await prisma.$executeRaw`
      CALL irl_set_saved_outing(${auth.user.userId}, ${outingId}, true)
    `;
  } catch (error) {
    rethrowCourseProcedureError(error);
  }

  const saved = await prisma.savedOuting.findUnique({
    where: { studentId_outingId: { studentId: auth.user.userId, outingId } },
    select: { reminderEnabled: true },
  });
  if (!saved) {
    throw new AppError(
      500,
      "SAVED_OUTING_WRITE_FAILED",
      "The outing could not be saved",
    );
  }

  return { outingId: String(outingId), saved: true, ...saved };
}

export async function unsaveOuting(studentId: number, outingId: number) {
  try {
    await prisma.$executeRaw`
      CALL irl_set_saved_outing(${studentId}, ${outingId}, false)
    `;
  } catch (error) {
    rethrowCourseProcedureError(error);
  }
}

export async function setOutingReminder(
  studentId: number,
  outingId: number,
  enabled: boolean,
) {
  const saved = await prisma.savedOuting.findUnique({
    where: { studentId_outingId: { studentId, outingId } },
    select: {
      reminderEnabled: true,
      reminderSentAt: true,
      outing: {
        select: {
          startAt: true,
          status: true,
          host: { select: { user: { select: { deletedAt: true } } } },
        },
      },
    },
  });
  if (!saved) {
    throw new AppError(404, "SAVED_OUTING_NOT_FOUND", "Save the outing first");
  }
  if (
    enabled &&
    (saved.outing.startAt <= new Date() ||
      saved.outing.status === "cancelled" ||
      saved.outing.host.user.deletedAt !== null)
  ) {
    throw new AppError(
      409,
      "REMINDER_NOT_AVAILABLE",
      "Reminders are only available for upcoming, visible outings",
    );
  }

  const updated = await prisma.savedOuting.update({
    where: { studentId_outingId: { studentId, outingId } },
    data: { reminderEnabled: enabled },
    select: { reminderEnabled: true, reminderSentAt: true },
  });
  return { outingId: String(outingId), saved: true, ...updated };
}

export async function getParticipatingOutings(
  auth: AuthContext,
  query: ParticipatingQuery,
) {
  const studentId = auth.user.userId;
  const where = {
    studentId,
    joinStatus:
      query.status === "all" ? { in: ["pending", "accepted"] } : query.status,
    outing: {
      ...visibleOutingWhere(auth),
      status: "open",
      startAt: { gt: new Date() },
    },
  } satisfies Prisma.ParticipationWhereInput;

  const [totalItems, rows] = await prisma.$transaction([
    prisma.participation.count({ where }),
    prisma.participation.findMany({
      where,
      orderBy: { outing: { startAt: "asc" } },
      skip: (query.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        joinStatus: true,
        attendanceStatus: true,
        outing: {
          select: {
            ...cardSelect,
            saves: {
              where: { studentId },
              select: { reminderEnabled: true },
              take: 1,
            },
          },
        },
      },
    }),
  ]);

  return {
    outings: rows.map((row) => ({
      ...cardDto(row.outing, row.outing.saves),
      joinStatus: row.joinStatus,
      attendanceStatus: row.attendanceStatus,
    })),
    pagination: pagination(query.page, totalItems),
  };
}

export async function getSavedOutings(auth: AuthContext, query: SavedQuery) {
  const studentId = auth.user.userId;
  const now = new Date();
  const where = {
    studentId,
    AND: [{ outing: visibleOutingWhere(auth) }],
    ...(query.scope === "upcoming"
      ? { outing: { startAt: { gt: now } } }
      : query.scope === "past"
        ? { outing: { endAt: { lt: now } } }
        : {
            reminderEnabled: true,
            outing: { startAt: { gt: now }, status: { not: "cancelled" } },
          }),
  } satisfies Prisma.SavedOutingWhereInput;
  const orderBy =
    query.scope === "past"
      ? ({ outing: { endAt: "desc" } } as const)
      : ({ outing: { startAt: "asc" } } as const);

  const [totalItems, rows] = await prisma.$transaction([
    prisma.savedOuting.count({ where }),
    prisma.savedOuting.findMany({
      where,
      orderBy,
      skip: (query.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        savedAt: true,
        reminderEnabled: true,
        reminderSentAt: true,
        outing: { select: cardSelect },
      },
    }),
  ]);

  return {
    outings: rows.map((row) => ({
      ...cardDto(row.outing, [row]),
      savedAt: row.savedAt,
    })),
    pagination: pagination(query.page, totalItems),
  };
}

export async function getOutingHistory(auth: AuthContext, query: HistoryQuery) {
  const studentId = auth.user.userId;
  const where = {
    status: "completed",
    AND: [visibleOutingWhere(auth)],
    OR: [
      { hostStudentId: studentId },
      { participations: { some: { studentId, joinStatus: "accepted" } } },
    ],
  } satisfies Prisma.OutingWhereInput;

  const [totalItems, outings] = await prisma.$transaction([
    prisma.outing.count({ where }),
    prisma.outing.findMany({
      where,
      orderBy: { endAt: "desc" },
      skip: (query.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        ...cardSelect,
        participations: {
          where: { studentId, joinStatus: "accepted" },
          select: { joinStatus: true, attendanceStatus: true },
          take: 1,
        },
        saves: {
          where: { studentId },
          select: { reminderEnabled: true },
          take: 1,
        },
      },
    }),
  ]);

  return {
    outings: outings.map((outing) => {
      const participation = outing.participations[0];
      const isHost = outing.hostStudentId === studentId;
      return {
        ...cardDto(outing, outing.saves),
        myRole: isHost ? "host" : "participant",
        joinStatus: isHost ? null : (participation?.joinStatus ?? null),
        attendanceStatus: isHost
          ? null
          : (participation?.attendanceStatus ?? null),
      };
    }),
    pagination: pagination(query.page, totalItems),
  };
}
