import { prisma } from "../../config/prisma";
import { rethrowCourseProcedureError } from "../../shared/course-procedure-errors";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import { cancelStudentCarpoolForOuting } from "../carpool/carpool.service";
import { visibleOutingWhere } from "../outings/outings.service";
import type {
  AttendanceStatus,
  ParticipationStatus,
} from "./participation.validation";

function participationKey(studentId: number, outingId: number) {
  return {
    studentId_outingId: {
      studentId,
      outingId,
    },
  };
}

export async function listParticipationNotifications(auth: AuthContext) {
  const [rows, decisions] = await Promise.all([
    prisma.participation.findMany({
      where: { joinStatus: "pending", student: { user: { deletedAt: null } }, outing: { hostStudentId: auth.user.userId, removedAt: null, status: "open", startAt: { gt: new Date() } } },
      orderBy: [{ requestedAt: "desc" }, { studentId: "desc" }], take: 100,
      select: { studentId: true, outingId: true, requestedAt: true, student: { select: { user: { select: { fullName: true } } } }, outing: { select: { title: true } } },
    }),
    prisma.participation.findMany({
      where: { studentId: auth.user.userId, joinStatus: { in: ["accepted", "rejected"] }, decisionAt: { not: null }, outing: { ...visibleOutingWhere(auth), removedAt: null } },
      orderBy: [{ decisionAt: "desc" }, { outingId: "desc" }], take: 100,
      select: { outingId: true, joinStatus: true, decisionAt: true, outing: { select: { title: true } } },
    }),
  ]);
  return [
    ...rows.map(row => ({ id: `join:${row.outingId}:${row.studentId}:${row.requestedAt.toISOString()}`, kind: "join_request", title: "New join request", detail: `${row.student.user.fullName} wants to join ${row.outing.title}`, href: `/student/outings?requests=${row.outingId}`, date: row.requestedAt.toISOString() })),
    ...decisions.map(row => ({
      id: `join-decision:${row.outingId}:${row.joinStatus}:${row.decisionAt!.toISOString()}`,
      kind: row.joinStatus === "accepted" ? "join_accepted" : "join_rejected",
      title: row.joinStatus === "accepted" ? "You're going! Request accepted" : "Join request declined",
      detail: `Your request to join ${row.outing.title} was ${row.joinStatus === "accepted" ? "accepted" : "declined"}.`,
      href: `/student/outings/${row.outingId}`, date: row.decisionAt!.toISOString(),
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
}
// make sure the user is the host of the outing
function requireHost(hostStudentId: number, userId: number): void {
  if (hostStudentId !== userId) {
    throw new AppError(
      403,
      "OUTING_FORBIDDEN",
      "Only the outing host can manage participation requests",
    );
  }
}
// see if the outing is open and in the future
function requireOpenFutureOuting(status: string, startAt: Date): void {
  if (status !== "open") {
    throw new AppError(409, "OUTING_STATE_CONFLICT", "The outing must be open");
  }

  if (startAt <= new Date()) {
    throw new AppError(
      409,
      "OUTING_TIME_CONFLICT",
      "The outing has already started",
    );
  }
}
// you can only request to join an outing if not already joined
function duplicateParticipationError(): AppError {
  return new AppError(
    409,
    "PARTICIPATION_ALREADY_EXISTS",
    "A participation request already exists for this outing",
  );
}

export async function requestParticipation(
  auth: AuthContext,
  outingId: number,
) {
  const student = auth.user.student;
  if (!student) {
    throw new AppError(
      403,
      "STUDENT_PROFILE_REQUIRED",
      "Student profile is required",
    );
  }
  // A direct join must not reopen an outing hidden by its host's deletion.
  // Match the outing detail endpoint's 404 instead of revealing the record.
  const outing = await prisma.outing.findFirst({
    where: {
      outingId,
      removedAt: null,
      host: { user: { deletedAt: null } },
    },
    select: {
      outingId: true,
      hostStudentId: true,
      status: true,
      startAt: true,
      capacity: true,
      audienceGender: true,
      minAcademicYear: true,
      maxAcademicYear: true,
    },
  });

  if (!outing) {
    throw new AppError(404, "OUTING_NOT_FOUND", "Outing does not exist");
  }

  requireOpenFutureOuting(outing.status, outing.startAt);
  // the student is not the host
  if (outing.hostStudentId === auth.user.userId) {
    throw new AppError(
      409,
      "HOST_CANNOT_JOIN",
      "The outing host cannot request to join their own outing",
    );
  }

  const acceptedCount = await prisma.participation.count({
    where: { outingId, joinStatus: "accepted" },
  });
  if (acceptedCount >= outing.capacity) {
    throw new AppError(
      409,
      "OUTING_CAPACITY_CONFLICT",
      "The outing is at capacity",
    );
  }
  // check outing restrictions
  if (
    outing.audienceGender !== "all" &&
    outing.audienceGender !== auth.user.gender
  ) {
    throw new AppError(
      403,
      "OUTING_NOT_ELIGIBLE",
      "The student does not meet this outing's audience restrictions",
    );
  }

  if (
    (outing.minAcademicYear !== null &&
      student.academicYear < outing.minAcademicYear) ||
    (outing.maxAcademicYear !== null &&
      student.academicYear > outing.maxAcademicYear)
  ) {
    throw new AppError(
      403,
      "OUTING_NOT_ELIGIBLE",
      "The student does not meet this outing's academic-year restrictions",
    );
  }
  // no blockers
  const block = await prisma.userBlock.findFirst({
    where: {
      OR: [
        {
          blockingUserId: auth.user.userId,
          blockedUserId: outing.hostStudentId,
        },
        {
          blockingUserId: outing.hostStudentId,
          blockedUserId: auth.user.userId,
        },
      ],
    },
    select: { blockingUserId: true },
  });

  if (block) {
    throw new AppError(
      403,
      "OUTING_NOT_ELIGIBLE",
      "Participation is unavailable because one student blocked the other",
    );
  }

  const existing = await prisma.participation.findUnique({
    where: participationKey(auth.user.userId, outingId),
    select: { joinStatus: true },
  });
  if (existing) {
    if (existing.joinStatus !== "rejected") {
      throw duplicateParticipationError();
    }

    const reapplied = await prisma.participation.updateMany({
      where: {
        studentId: auth.user.userId,
        outingId,
        joinStatus: "rejected",
      },
      data: {
        joinStatus: "pending",
        requestedAt: new Date(),
        attendanceStatus: "not_recorded",
        studentContactConsent: false,
        hostContactConsent: false,
      },
    });
    if (reapplied.count !== 1) throw duplicateParticipationError();

    return {
      outingId: String(outingId),
      joinStatus: "pending",
    };
  }

  try {
    const participation = await prisma.participation.create({
      data: {
        studentId: auth.user.userId,
        outingId,
      },
      select: {
        outingId: true,
        joinStatus: true,
      },
    });

    return {
      outingId: String(participation.outingId),
      joinStatus: participation.joinStatus,
    };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      throw duplicateParticipationError();
    }
    throw error;
  }
}

export async function removeParticipation(
  studentId: number,
  outingId: number,
): Promise<void> {
  const participation = await prisma.participation.findFirst({
    where: { studentId, outingId, outing: { host: { user: { deletedAt: null } } } },
    select: {
      joinStatus: true,
      outing: {
        select: { startAt: true },
      },
    },
  });

  if (!participation) {
    throw new AppError(
      404,
      "PARTICIPATION_NOT_FOUND",
      "Participation does not exist",
    );
  }

  if (!["pending", "accepted"].includes(participation.joinStatus)) {
    throw new AppError(
      409,
      "PARTICIPATION_STATE_CONFLICT",
      "Only pending or accepted participation can be removed",
    );
  }

  if (participation.outing.startAt <= new Date()) {
    throw new AppError(
      409,
      "OUTING_TIME_CONFLICT",
      "Participation cannot be removed after the outing starts",
    );
  }

  await prisma.$transaction(async (tx) => {
    await cancelStudentCarpoolForOuting(tx, studentId, outingId);
    await tx.participation.delete({
      where: participationKey(studentId, outingId),
    });
  });
}

export async function getOwnParticipation(studentId: number, outingId: number) {
  const participation = await prisma.participation.findFirst({
    where: { studentId, outingId, outing: { host: { user: { deletedAt: null } } } },
    select: {
      requestedAt: true,
      joinStatus: true,
      attendanceStatus: true,
      studentContactConsent: true,
      hostContactConsent: true,
      outing: {
        select: {
          host: {
            select: {
              user: { select: { contact: true } },
            },
          },
        },
      },
    },
  });

  if (!participation) {
    throw new AppError(
      404,
      "PARTICIPATION_NOT_FOUND",
      "Participation does not exist",
    );
  }

  return {
    outingId: String(outingId),
    requestedAt: participation.requestedAt,
    joinStatus: participation.joinStatus,
    attendanceStatus: participation.attendanceStatus,
    studentContactConsent: participation.studentContactConsent,
    hostContactConsent: participation.hostContactConsent,
    hostContact:
      participation.joinStatus === "accepted" &&
      participation.studentContactConsent &&
      participation.hostContactConsent
        ? participation.outing.host.user.contact
        : null,
  };
}

export async function getParticipationRequests(
  hostStudentId: number,
  outingId: number,
  status: ParticipationStatus | undefined,
) {
  const outing = await prisma.outing.findUnique({
    where: { outingId },
    select: { hostStudentId: true },
  });

  if (!outing) {
    throw new AppError(404, "OUTING_NOT_FOUND", "Outing does not exist");
  }
  requireHost(outing.hostStudentId, hostStudentId);

  const requests = await prisma.participation.findMany({
    where: {
      outingId,
      ...(status ? { joinStatus: status } : {}),
    },
    orderBy: { requestedAt: "desc" },
    select: {
      studentId: true,
      requestedAt: true,
      joinStatus: true,
      attendanceStatus: true,
      studentContactConsent: true,
      hostContactConsent: true,
      student: {
        select: {
          academicYear: true,
          user: {
            select: {
              fullName: true,
              gender: true,
              contact: true,
              deletedAt: true,
              profilePhotoUrl: true,
            },
          },
        },
      },
    },
  });

  return {
    requests: requests.map((request) => ({
      studentId: request.student.user.deletedAt ? null : String(request.studentId),
      fullName: request.student.user.deletedAt ? "Deleted account" : request.student.user.fullName,
      ...(!request.student.user.deletedAt && request.student.user.profilePhotoUrl
        ? { profilePhotoUrl: request.student.user.profilePhotoUrl }
        : {}),
      academicYear: request.student.user.deletedAt ? null : request.student.academicYear,
      gender: request.student.user.deletedAt ? null : request.student.user.gender,
      requestedAt: request.requestedAt,
      joinStatus: request.joinStatus,
      attendanceStatus: request.attendanceStatus,
      studentContactConsent: request.studentContactConsent,
      hostContactConsent: request.hostContactConsent,
      studentContact:
        !request.student.user.deletedAt &&
        request.joinStatus === "accepted" &&
        request.studentContactConsent &&
        request.hostContactConsent
          ? request.student.user.contact
          : null,
    })),
  };
}

export async function approveParticipation(
  hostStudentId: number,
  outingId: number,
  studentId: number,
) {
  const outing = await prisma.outing.findUnique({
    where: { outingId },
    select: {
      hostStudentId: true,
      status: true,
      startAt: true,
      removedAt: true,
    },
  });
  if (!outing) {
    throw new AppError(404, "OUTING_NOT_FOUND", "Outing does not exist");
  }
  requireHost(outing.hostStudentId, hostStudentId);
  if (outing.removedAt) {
    throw new AppError(
      409,
      "OUTING_STATE_CONFLICT",
      "Removed outings cannot accept participants",
    );
  }
  requireOpenFutureOuting(outing.status, outing.startAt);

  const participation = await prisma.participation.findUnique({
    where: participationKey(studentId, outingId),
    select: { joinStatus: true },
  });
  if (!participation) {
    throw new AppError(
      404,
      "PARTICIPATION_NOT_FOUND",
      "Participation does not exist",
    );
  }
  if (participation.joinStatus !== "pending") {
    throw new AppError(
      409,
      "PARTICIPATION_STATE_CONFLICT",
      "Only pending participation can be accepted",
    );
  }

  try {
    await prisma.$executeRaw`
      CALL irl_approve_participation(${hostStudentId}, ${outingId}, ${studentId})
    `;
  } catch (error) {
    rethrowCourseProcedureError(error);
  }

  return {
    outingId: String(outingId),
    studentId: String(studentId),
    joinStatus: "accepted",
  };
}

export async function rejectParticipation(
  hostStudentId: number,
  outingId: number,
  studentId: number,
) {
  const outing = await prisma.outing.findUnique({
    where: { outingId },
    select: { hostStudentId: true, status: true, startAt: true },
  });

  if (!outing) {
    throw new AppError(404, "OUTING_NOT_FOUND", "Outing does not exist");
  }
  requireHost(outing.hostStudentId, hostStudentId);
  requireOpenFutureOuting(outing.status, outing.startAt);

  const participation = await prisma.participation.findUnique({
    where: participationKey(studentId, outingId),
    select: { joinStatus: true },
  });
  if (!participation) {
    throw new AppError(
      404,
      "PARTICIPATION_NOT_FOUND",
      "Participation does not exist",
    );
  }
  if (participation.joinStatus !== "pending") {
    throw new AppError(
      409,
      "PARTICIPATION_STATE_CONFLICT",
      "Only pending participation can be rejected",
    );
  }

  const updated = await prisma.participation.updateMany({
    where: { outingId, studentId, joinStatus: "pending" },
    data: { joinStatus: "rejected" },
  });
  if (updated.count !== 1) {
    throw new AppError(
      409,
      "PARTICIPATION_STATE_CONFLICT",
      "Only pending participation can be rejected",
    );
  }

  return {
    outingId: String(outingId),
    studentId: String(studentId),
    joinStatus: "rejected",
  };
}

export async function recordAttendance(
  hostStudentId: number,
  outingId: number,
  studentId: number,
  attendanceStatus: AttendanceStatus,
) {
  const participation = await prisma.participation.findUnique({
    where: participationKey(studentId, outingId),
    select: {
      joinStatus: true,
      outing: {
        select: {
          hostStudentId: true,
          status: true,
          endAt: true,
        },
      },
    },
  });

  if (!participation) {
    throw new AppError(
      404,
      "PARTICIPATION_NOT_FOUND",
      "Participation does not exist",
    );
  }

  requireHost(participation.outing.hostStudentId, hostStudentId);

  if (participation.outing.status === "cancelled") {
    throw new AppError(
      409,
      "OUTING_STATE_CONFLICT",
      "Attendance cannot be recorded for a cancelled outing",
    );
  }

  if (participation.outing.endAt > new Date()) {
    throw new AppError(
      409,
      "OUTING_TIME_CONFLICT",
      "Attendance can only be recorded after the outing ends",
    );
  }

  if (participation.joinStatus !== "accepted") {
    throw new AppError(
      409,
      "PARTICIPATION_STATE_CONFLICT",
      "Attendance can only be recorded for accepted participants",
    );
  }

  const updated = await prisma.participation.update({
    where: participationKey(studentId, outingId),
    data: { attendanceStatus },
    select: { attendanceStatus: true },
  });

  return {
    outingId: String(outingId),
    studentId: String(studentId),
    attendanceStatus: updated.attendanceStatus,
  };
}

export async function setStudentContactConsent(
  studentId: number,
  outingId: number,
  consent: boolean,
) {
  const participation = await prisma.participation.findFirst({
    where: { studentId, outingId, outing: { host: { user: { deletedAt: null } } } },
    select: {
      joinStatus: true,
      hostContactConsent: true,
      outing: {
        select: {
          host: {
            select: {
              user: { select: { contact: true } },
            },
          },
        },
      },
    },
  });

  if (!participation) {
    throw new AppError(
      404,
      "PARTICIPATION_NOT_FOUND",
      "Participation does not exist",
    );
  }

  if (participation.joinStatus !== "accepted") {
    throw new AppError(
      409,
      "PARTICIPATION_STATE_CONFLICT",
      "Contact consent is only available to accepted participants",
    );
  }

  await prisma.participation.update({
    where: participationKey(studentId, outingId),
    data: { studentContactConsent: consent },
  });

  return {
    outingId: String(outingId),
    studentContactConsent: consent,
    hostContactConsent: participation.hostContactConsent,
    hostContact:
      consent && participation.hostContactConsent
        ? participation.outing.host.user.contact
        : null,
  };
}

export async function setHostContactConsent(
  hostStudentId: number,
  outingId: number,
  studentId: number,
  consent: boolean,
) {
  const participation = await prisma.participation.findFirst({
    where: { studentId, outingId, student: { user: { deletedAt: null } } },
    select: {
      joinStatus: true,
      studentContactConsent: true,
      student: {
        select: {
          user: { select: { contact: true } },
        },
      },
      outing: { select: { hostStudentId: true } },
    },
  });

  if (!participation) {
    throw new AppError(
      404,
      "PARTICIPATION_NOT_FOUND",
      "Participation does not exist",
    );
  }

  requireHost(participation.outing.hostStudentId, hostStudentId);

  if (participation.joinStatus !== "accepted") {
    throw new AppError(
      409,
      "PARTICIPATION_STATE_CONFLICT",
      "Contact consent is only available for accepted participants",
    );
  }

  await prisma.participation.update({
    where: participationKey(studentId, outingId),
    data: { hostContactConsent: consent },
  });

  return {
    outingId: String(outingId),
    studentId: String(studentId),
    studentContactConsent: participation.studentContactConsent,
    hostContactConsent: consent,
    studentContact:
      consent && participation.studentContactConsent
        ? participation.student.user.contact
        : null,
  };
}
