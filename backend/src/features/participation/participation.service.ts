import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import type { ParticipationStatus } from "./participation.validation";

function participationKey(studentId: number, outingId: number) {
  return {
    studentId_outingId: {
      studentId,
      outingId,
    },
  };
}

function requireHost(hostStudentId: number, userId: number): void {
  if (hostStudentId !== userId) {
    throw new AppError(
      403,
      "OUTING_FORBIDDEN",
      "Only the outing host can manage participation requests",
    );
  }
}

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

  const outing = await prisma.outing.findUnique({
    where: { outingId },
    select: {
      outingId: true,
      hostStudentId: true,
      status: true,
      startAt: true,
      audienceGender: true,
      minAcademicYear: true,
      maxAcademicYear: true,
    },
  });

  if (!outing) {
    throw new AppError(404, "OUTING_NOT_FOUND", "Outing does not exist");
  }

  requireOpenFutureOuting(outing.status, outing.startAt);

  if (outing.hostStudentId === auth.user.userId) {
    throw new AppError(
      409,
      "HOST_CANNOT_JOIN",
      "The outing host cannot request to join their own outing",
    );
  }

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
  if (existing) throw duplicateParticipationError();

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
  const participation = await prisma.participation.findUnique({
    where: participationKey(studentId, outingId),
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

  if (!["pending", "approved"].includes(participation.joinStatus)) {
    throw new AppError(
      409,
      "PARTICIPATION_STATE_CONFLICT",
      "Only pending or approved participation can be removed",
    );
  }

  if (participation.outing.startAt <= new Date()) {
    throw new AppError(
      409,
      "OUTING_TIME_CONFLICT",
      "Participation cannot be removed after the outing starts",
    );
  }

  await prisma.participation.delete({
    where: participationKey(studentId, outingId),
  });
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
      student: {
        select: {
          academicYear: true,
          user: {
            select: {
              fullName: true,
              gender: true,
            },
          },
        },
      },
    },
  });

  return {
    requests: requests.map((request) => ({
      studentId: String(request.studentId),
      fullName: request.student.user.fullName,
      academicYear: request.student.academicYear,
      gender: request.student.user.gender,
      requestedAt: request.requestedAt,
      joinStatus: request.joinStatus,
    })),
  };
}

export async function approveParticipation(
  hostStudentId: number,
  outingId: number,
  studentId: number,
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT "outingId"
      FROM "Outing"
      WHERE "outingId" = ${outingId}
      FOR UPDATE
    `;

    const outing = await tx.outing.findUnique({
      where: { outingId },
      select: {
        hostStudentId: true,
        status: true,
        startAt: true,
        capacity: true,
      },
    });

    if (!outing) {
      throw new AppError(404, "OUTING_NOT_FOUND", "Outing does not exist");
    }
    requireHost(outing.hostStudentId, hostStudentId);
    requireOpenFutureOuting(outing.status, outing.startAt);

    const participation = await tx.participation.findUnique({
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
        "Only pending participation can be approved",
      );
    }

    const approvedCount = await tx.participation.count({
      where: { outingId, joinStatus: "approved" },
    });
    if (approvedCount >= outing.capacity) {
      throw new AppError(
        409,
        "OUTING_CAPACITY_CONFLICT",
        "The outing is at capacity",
      );
    }

    const updated = await tx.participation.updateMany({
      where: { outingId, studentId, joinStatus: "pending" },
      data: { joinStatus: "approved" },
    });
    if (updated.count !== 1) {
      throw new AppError(
        409,
        "PARTICIPATION_STATE_CONFLICT",
        "Only pending participation can be approved",
      );
    }

    return {
      outingId: String(outingId),
      studentId: String(studentId),
      joinStatus: "approved",
    };
  });
}

export async function rejectParticipation(
  hostStudentId: number,
  outingId: number,
  studentId: number,
) {
  const outing = await prisma.outing.findUnique({
    where: { outingId },
    select: { hostStudentId: true },
  });

  if (!outing) {
    throw new AppError(404, "OUTING_NOT_FOUND", "Outing does not exist");
  }
  requireHost(outing.hostStudentId, hostStudentId);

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
