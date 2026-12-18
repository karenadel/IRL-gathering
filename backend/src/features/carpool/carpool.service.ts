import type { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import { visibleOutingWhere } from "../outings/outings.service";
import type {
  CreateRideInput,
  MyCarpoolsTab,
  RequestStatus,
  RideStatus,
  UpdateRideInput,
} from "./carpool.validation";

const PAGE_SIZE = 20;
const END_BUFFER_MS = 2 * 60 * 60 * 1000;

type DbClient = Prisma.TransactionClient | typeof prisma;

function pagination(page: number, totalItems: number) {
  return {
    page,
    pageSize: PAGE_SIZE,
    totalItems,
    totalPages: Math.ceil(totalItems / PAGE_SIZE),
  };
}

async function outingMembershipFrom(
  client: DbClient,
  studentId: number,
  outingId: number,
) {
  const outing = await client.outing.findUnique({
    where: { outingId },
    select: {
      outingId: true,
      hostStudentId: true,
      status: true,
      startAt: true,
      endAt: true,
      participations: {
        where: { studentId, joinStatus: "accepted" },
        select: { studentId: true },
        take: 1,
      },
    },
  });
  if (!outing) {
    throw new AppError(404, "OUTING_NOT_FOUND", "Outing does not exist");
  }
  const isMember =
    outing.hostStudentId === studentId || outing.participations.length > 0;
  if (!isMember) {
    throw new AppError(
      403,
      "CARPOOL_FORBIDDEN",
      "Carpool is available only to the host and accepted participants",
    );
  }
  return outing;
}

function requireOpenOuting(status: string, endAt: Date): void {
  if (status !== "open" || endAt <= new Date()) {
    throw new AppError(
      409,
      "OUTING_STATE_CONFLICT",
      "Carpool actions require an open outing that has not ended",
    );
  }
}

function validateDeparture(departureAt: Date, outingEndAt: Date): void {
  const now = new Date();
  const latestDeparture = new Date(outingEndAt.getTime() - END_BUFFER_MS);
  if (departureAt <= now) {
    throw new AppError(
      409,
      "RIDE_TIME_CONFLICT",
      "The ride departure must be in the future",
    );
  }
  if (departureAt > latestDeparture) {
    throw new AppError(
      409,
      "RIDE_TIME_CONFLICT",
      "The ride must depart at least two hours before the outing ends",
    );
  }
}

async function rideFrom(client: DbClient, outingId: number, rideId: number) {
  const ride = await client.carpoolRide.findFirst({
    where: { rideId, outingId },
    select: {
      rideId: true,
      outingId: true,
      driverStudentId: true,
      departureAt: true,
      departureArea: true,
      seatCapacity: true,
      rideStatus: true,
      outing: { select: { status: true, endAt: true } },
    },
  });
  if (!ride) {
    throw new AppError(404, "RIDE_NOT_FOUND", "Ride does not exist in this outing");
  }
  return ride;
}

function requireDriver(driverStudentId: number, studentId: number): void {
  if (driverStudentId !== studentId) {
    throw new AppError(403, "RIDE_FORBIDDEN", "Only the driver can manage this ride");
  }
}

function requireOpenFutureRide(rideStatus: string, departureAt: Date): void {
  if (rideStatus !== "open") {
    throw new AppError(409, "RIDE_STATE_CONFLICT", "The ride must be open");
  }
  if (departureAt <= new Date()) {
    throw new AppError(409, "RIDE_TIME_CONFLICT", "The ride has already departed");
  }
}

function toCarpoolRideDto(
  studentId: number,
  ride: {
    rideId: number;
    driverStudentId: number;
    departureAt: Date;
    departureArea: string;
    seatCapacity: number;
    rideStatus: string;
    driver: {
      user: {
        userId: number;
        fullName: string;
        contact: string | null;
        deletedAt?: Date | null;
      };
    };
    requests: Array<{
      requestStatus: string;
      passengerContactConsent: boolean;
      driverContactConsent: boolean;
    }>;
    _count: { requests: number };
  },
) {
  const ownRequest = ride.requests[0];
  const driverDeleted = Boolean(ride.driver.user.deletedAt);
  const revealDriverContact =
    !driverDeleted &&
    ride.rideStatus !== "cancelled" &&
    ownRequest?.requestStatus === "accepted" &&
    ownRequest.passengerContactConsent &&
    ownRequest.driverContactConsent;
  return {
    id: String(ride.rideId),
    departureAt: ride.departureAt,
    departureArea: ride.departureArea,
    seatCapacity: ride.seatCapacity,
    acceptedPassengers: ride._count.requests,
    availableSeats: Math.max(0, ride.seatCapacity - ride._count.requests),
    rideStatus: ride.rideStatus,
    driver: {
      id: String(ride.driver.user.userId),
      name: driverDeleted ? "Deleted account" : ride.driver.user.fullName,
    },
    isDriver: ride.driverStudentId === studentId,
    myRequestStatus: ownRequest?.requestStatus ?? null,
    passengerContactConsent: ownRequest?.passengerContactConsent ?? false,
    driverContactConsent: ownRequest?.driverContactConsent ?? false,
    driverContact: revealDriverContact ? ride.driver.user.contact : null,
  };
}

export async function getRides(
  studentId: number,
  outingId: number,
  query: { status: RideStatus | "all"; page: number },
) {
  await outingMembershipFrom(prisma, studentId, outingId);
  const where = {
    outingId,
    ...(query.status === "all" ? {} : { rideStatus: query.status }),
  } satisfies Prisma.CarpoolRideWhereInput;

  const [totalItems, rides] = await prisma.$transaction([
    prisma.carpoolRide.count({ where }),
    prisma.carpoolRide.findMany({
      where,
      orderBy: [{ departureAt: "asc" }, { rideId: "asc" }],
      skip: (query.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        rideId: true,
        driverStudentId: true,
        departureAt: true,
        departureArea: true,
        seatCapacity: true,
        rideStatus: true,
        driver: {
          select: { user: { select: { userId: true, fullName: true, contact: true } } },
        },
        requests: {
          where: { studentId },
          select: {
            requestStatus: true,
            passengerContactConsent: true,
            driverContactConsent: true,
          },
          take: 1,
        },
        _count: {
          select: { requests: { where: { requestStatus: "accepted" } } },
        },
      },
    }),
  ]);

  return {
    rides: rides.map((ride) => toCarpoolRideDto(studentId, ride)),
    pagination: pagination(query.page, totalItems),
  };
}




export async function getMyCarpools(
  auth: AuthContext,
  query: { tab: MyCarpoolsTab; outingId?: number; page: number },
) {
  const studentId = auth.user.userId;

  const eligibleOutingWhere: Prisma.OutingWhereInput = {
    AND: [
      { removedAt: null },
      visibleOutingWhere(auth),
      {
        OR: [
          { hostStudentId: studentId },
          {
            participations: {
              some: { studentId, joinStatus: "accepted" },
            },
          },
        ],
      },
    ],
  };

  const tabPredicate: Prisma.CarpoolRideWhereInput =
    query.tab === "offered"
      ? { driverStudentId: studentId }
      : query.tab === "joined"
        ? {
            requests: {
              some: {
                studentId,
                requestStatus: { in: ["pending", "accepted"] },
              },
            },
          }
        : {
            OR: [
              { driverStudentId: studentId },
              {
                requests: {
                  some: {
                    studentId,
                    requestStatus: { in: ["pending", "accepted"] },
                  },
                },
              },
            ],
          };

  const tabWhere: Prisma.CarpoolRideWhereInput = {
    AND: [tabPredicate, { outing: eligibleOutingWhere }],
  };

  const filteredWhere: Prisma.CarpoolRideWhereInput = {
    AND: [
      tabWhere,
      ...(query.outingId !== undefined
        ? [{ outingId: query.outingId }]
        : []),
    ],
  };

  const [tabOutings, totalItems, rides] = await Promise.all([
    prisma.outing.findMany({
      where: {
        AND: [
          eligibleOutingWhere,
          { carpoolRides: { some: tabPredicate } },
        ],
      },
      orderBy: [{ startAt: "asc" }, { title: "asc" }],
      select: {
        outingId: true,
        title: true,
        startAt: true,
      },
    }),
    prisma.carpoolRide.count({ where: filteredWhere }),
    prisma.carpoolRide.findMany({
      where: filteredWhere,
      orderBy: [{ departureAt: "asc" }, { rideId: "asc" }],
      skip: (query.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        rideId: true,
        driverStudentId: true,
        departureAt: true,
        departureArea: true,
        seatCapacity: true,
        rideStatus: true,
        driver: {
          select: {
            user: {
              select: {
                userId: true,
                fullName: true,
                contact: true,
                deletedAt: true,
              },
            },
          },
        },
        outing: {
          select: {
            outingId: true,
            title: true,
            startAt: true,
            endAt: true,
            status: true,
            venue: {
              select: {
                venueName: true,
                generalArea: true,
              },
            },
          },
        },
        requests: {
          where: { studentId },
          select: {
            requestStatus: true,
            passengerContactConsent: true,
            driverContactConsent: true,
          },
          take: 1,
        },
        _count: {
          select: {
            requests: { where: { requestStatus: "accepted" } },
          },
        },
      },
    }),
  ]);

  return {
    rides: rides.map((ride) => ({
      ...toCarpoolRideDto(studentId, ride),
      outing: {
        id: String(ride.outing.outingId),
        title: ride.outing.title,
        startAt: ride.outing.startAt,
        endAt: ride.outing.endAt,
        status: ride.outing.status,
        venueName: ride.outing.venue.venueName,
        generalArea: ride.outing.venue.generalArea,
      },
    })),
    outingOptions: tabOutings.map((outing) => ({
      id: String(outing.outingId),
      title: outing.title,
      startAt: outing.startAt,
    })),
    pagination: pagination(query.page, totalItems),
  };
}


export async function createRide(
  studentId: number,
  outingId: number,
  input: CreateRideInput,
) {
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "outingId" FROM "Outing" WHERE "outingId" = ${outingId} FOR UPDATE`;
      const outing = await outingMembershipFrom(tx, studentId, outingId);
      requireOpenOuting(outing.status, outing.endAt);
      validateDeparture(input.departureAt, outing.endAt);
      const existingActiveRide = await tx.carpoolRide.findFirst({
        where: {
          driverStudentId: studentId,
          outingId,
          rideStatus: { in: ["open", "closed"] },
        },
        select: { rideId: true },
      });
      if (existingActiveRide) {
        throw new AppError(
          409,
          "RIDE_ALREADY_EXISTS",
          "A student can offer only one active ride per outing",
        );
      }
      const acceptedRide = await tx.carpoolRequest.findFirst({
        where: {
          studentId,
          requestStatus: "accepted",
          ride: { outingId, rideStatus: { not: "cancelled" } },
        },
        select: { rideId: true },
      });
      if (acceptedRide) {
        throw new AppError(
          409,
          "CARPOOL_ROLE_CONFLICT",
          "An accepted passenger cannot also drive for the same outing",
        );
      }
      const ride = await tx.carpoolRide.create({
        data: {
          driverStudentId: studentId,
          outingId,
          departureAt: input.departureAt,
          departureArea: input.departureArea,
          seatCapacity: input.seatCapacity,
        },
        select: { rideId: true, rideStatus: true },
      });
      await tx.carpoolRequest.updateMany({
        where: {
          studentId,
          requestStatus: "pending",
          ride: { outingId },
        },
        data: {
          requestStatus: "cancelled",
          passengerContactConsent: false,
          driverContactConsent: false,
        },
      });
      return { id: String(ride.rideId), rideStatus: ride.rideStatus };
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      throw new AppError(
        409,
        "RIDE_ALREADY_EXISTS",
        "A student can offer only one active ride per outing",
      );
    }
    throw error;
  }
}

export async function updateRide(
  studentId: number,
  outingId: number,
  rideId: number,
  input: UpdateRideInput,
) {
  await outingMembershipFrom(prisma, studentId, outingId);
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "rideId" FROM "CarpoolRide" WHERE "rideId" = ${rideId} FOR UPDATE`;
    const ride = await rideFrom(tx, outingId, rideId);
    requireDriver(ride.driverStudentId, studentId);
    requireOpenFutureRide(ride.rideStatus, ride.departureAt);
    requireOpenOuting(ride.outing.status, ride.outing.endAt);

    const departureAt = input.departureAt ?? ride.departureAt;
    validateDeparture(departureAt, ride.outing.endAt);
    if (input.seatCapacity !== undefined) {
      const acceptedCount = await tx.carpoolRequest.count({
        where: { rideId, requestStatus: "accepted" },
      });
      if (input.seatCapacity < acceptedCount) {
        throw new AppError(
          409,
          "RIDE_CAPACITY_CONFLICT",
          "Seat capacity cannot be lower than accepted passengers",
        );
      }
    }

    const updated = await tx.carpoolRide.update({
      where: { rideId },
      data: input,
      select: {
        rideId: true,
        departureAt: true,
        departureArea: true,
        seatCapacity: true,
        rideStatus: true,
      },
    });
    const { rideId: updatedRideId, ...details } = updated;
    return { id: String(updatedRideId), ...details };
  });
}

export async function closeRide(studentId: number, outingId: number, rideId: number) {
  await outingMembershipFrom(prisma, studentId, outingId);
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "rideId" FROM "CarpoolRide" WHERE "rideId" = ${rideId} FOR UPDATE`;
    const ride = await rideFrom(tx, outingId, rideId);
    requireDriver(ride.driverStudentId, studentId);
    requireOpenFutureRide(ride.rideStatus, ride.departureAt);
    const updated = await tx.carpoolRide.update({
      where: { rideId },
      data: { rideStatus: "closed" },
      select: { rideStatus: true },
    });
    await tx.carpoolRequest.updateMany({
      where: { rideId, requestStatus: "pending" },
      data: {
        requestStatus: "rejected",
        passengerContactConsent: false,
        driverContactConsent: false,
      },
    });
    return { id: String(rideId), rideStatus: updated.rideStatus };
  });
}

export async function cancelRide(studentId: number, outingId: number, rideId: number) {
  await outingMembershipFrom(prisma, studentId, outingId);
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "rideId" FROM "CarpoolRide" WHERE "rideId" = ${rideId} FOR UPDATE`;
    const ride = await rideFrom(tx, outingId, rideId);
    requireDriver(ride.driverStudentId, studentId);
    if (ride.rideStatus === "cancelled") {
      return { id: String(rideId), rideStatus: "cancelled" };
    }
    if (ride.departureAt <= new Date()) {
      throw new AppError(409, "RIDE_TIME_CONFLICT", "A departed ride cannot be cancelled");
    }
    const updated = await tx.carpoolRide.update({
      where: { rideId },
      data: { rideStatus: "cancelled" },
      select: { rideStatus: true },
    });
    await tx.carpoolRequest.updateMany({
      where: { rideId, requestStatus: { in: ["pending", "accepted"] } },
      data: {
        requestStatus: "cancelled",
        passengerContactConsent: false,
        driverContactConsent: false,
      },
    });
    return { id: String(rideId), rideStatus: updated.rideStatus };
  });
}

export async function requestSeat(studentId: number, outingId: number, rideId: number) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "outingId" FROM "Outing" WHERE "outingId" = ${outingId} FOR UPDATE`;
    await outingMembershipFrom(tx, studentId, outingId);
    const ride = await rideFrom(tx, outingId, rideId);
    requireOpenFutureRide(ride.rideStatus, ride.departureAt);
    requireOpenOuting(ride.outing.status, ride.outing.endAt);
    if (ride.driverStudentId === studentId) {
      throw new AppError(409, "DRIVER_SELF_REQUEST", "A driver cannot request their own ride");
    }
    const ownActiveRide = await tx.carpoolRide.findFirst({
      where: { outingId, driverStudentId: studentId, rideStatus: { not: "cancelled" } },
      select: { rideId: true },
    });
    if (ownActiveRide) {
      throw new AppError(
        409,
        "CARPOOL_ROLE_CONFLICT",
        "A driver cannot request another ride for the same outing",
      );
    }
    const accepted = await tx.carpoolRequest.findFirst({
      where: {
        studentId,
        requestStatus: "accepted",
        ride: { outingId, rideStatus: { not: "cancelled" } },
      },
      select: { rideId: true },
    });
    if (accepted) {
      throw new AppError(
        409,
        "PASSENGER_ALREADY_ACCEPTED",
        "The student already has an accepted ride for this outing",
      );
    }

    const existing = await tx.carpoolRequest.findUnique({
      where: { studentId_rideId: { studentId, rideId } },
      select: { requestStatus: true },
    });
    if (existing && ["pending", "accepted"].includes(existing.requestStatus)) {
      throw new AppError(
        409,
        "RIDE_REQUEST_EXISTS",
        "An active request already exists for this ride",
      );
    }
    const request = await tx.carpoolRequest.upsert({
      where: { studentId_rideId: { studentId, rideId } },
      create: { studentId, rideId },
      update: {
        requestedAt: new Date(),
        requestStatus: "pending",
        passengerContactConsent: false,
        driverContactConsent: false,
        leftAt: null,
      },
      select: { requestStatus: true },
    });
    return { rideId: String(rideId), requestStatus: request.requestStatus };
  });
}

export async function cancelOwnSeatRequest(
  studentId: number,
  outingId: number,
  rideId: number,
) {
  await outingMembershipFrom(prisma, studentId, outingId);
  const request = await prisma.carpoolRequest.findUnique({
    where: { studentId_rideId: { studentId, rideId } },
    select: {
      requestStatus: true,
      ride: { select: { outingId: true, departureAt: true } },
    },
  });
  if (!request || request.ride.outingId !== outingId) return;
  if (!["pending", "accepted"].includes(request.requestStatus)) return;
  if (request.ride.departureAt <= new Date()) {
    throw new AppError(409, "RIDE_TIME_CONFLICT", "A departed ride request cannot be cancelled");
  }
  await prisma.carpoolRequest.update({
    where: { studentId_rideId: { studentId, rideId } },
    data: {
      requestStatus: "cancelled",
      passengerContactConsent: false,
      driverContactConsent: false,
      leftAt: new Date(),
    },
  });
}

export async function getRideRequests(
  driverStudentId: number,
  outingId: number,
  rideId: number,
  query: { status: RequestStatus | "all"; page: number },
) {
  await outingMembershipFrom(prisma, driverStudentId, outingId);
  const ride = await rideFrom(prisma, outingId, rideId);
  requireDriver(ride.driverStudentId, driverStudentId);
  const where = {
    rideId,
    ...(query.status === "all" ? {} : { requestStatus: query.status }),
  } satisfies Prisma.CarpoolRequestWhereInput;
  const [totalItems, requests] = await prisma.$transaction([
    prisma.carpoolRequest.count({ where }),
    prisma.carpoolRequest.findMany({
      where,
      orderBy: { requestedAt: "desc" },
      skip: (query.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        studentId: true,
        requestedAt: true,
        requestStatus: true,
        passengerContactConsent: true,
        driverContactConsent: true,
        student: { select: { user: { select: { fullName: true, contact: true } } } },
      },
    }),
  ]);
  return {
    requests: requests.map((request) => ({
      studentId: String(request.studentId),
      fullName: request.student.user.fullName,
      requestedAt: request.requestedAt,
      requestStatus: request.requestStatus,
      passengerContactConsent: request.passengerContactConsent,
      driverContactConsent: request.driverContactConsent,
      passengerContact:
        ride.rideStatus !== "cancelled" &&
        request.requestStatus === "accepted" &&
        request.passengerContactConsent &&
        request.driverContactConsent
          ? request.student.user.contact
          : null,
    })),
    pagination: pagination(query.page, totalItems),
  };
}

export async function acceptSeatRequest(
  driverStudentId: number,
  outingId: number,
  rideId: number,
  passengerStudentId: number,
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "outingId" FROM "Outing" WHERE "outingId" = ${outingId} FOR UPDATE`;
    await tx.$queryRaw`SELECT "rideId" FROM "CarpoolRide" WHERE "rideId" = ${rideId} FOR UPDATE`;
    await outingMembershipFrom(tx, driverStudentId, outingId);
    await outingMembershipFrom(tx, passengerStudentId, outingId);
    const ride = await rideFrom(tx, outingId, rideId);
    requireDriver(ride.driverStudentId, driverStudentId);
    requireOpenFutureRide(ride.rideStatus, ride.departureAt);
    requireOpenOuting(ride.outing.status, ride.outing.endAt);

    const request = await tx.carpoolRequest.findUnique({
      where: { studentId_rideId: { studentId: passengerStudentId, rideId } },
      select: { requestStatus: true },
    });
    if (!request) {
      throw new AppError(404, "RIDE_REQUEST_NOT_FOUND", "Ride request does not exist");
    }
    if (request.requestStatus !== "pending") {
      throw new AppError(409, "RIDE_REQUEST_STATE_CONFLICT", "Only pending requests can be accepted");
    }
    const acceptedCount = await tx.carpoolRequest.count({
      where: { rideId, requestStatus: "accepted" },
    });
    if (acceptedCount >= ride.seatCapacity) {
      throw new AppError(409, "RIDE_CAPACITY_CONFLICT", "The ride has no available seats");
    }
    const otherAccepted = await tx.carpoolRequest.findFirst({
      where: {
        studentId: passengerStudentId,
        requestStatus: "accepted",
        rideId: { not: rideId },
        ride: { outingId, rideStatus: { not: "cancelled" } },
      },
      select: { rideId: true },
    });
    if (otherAccepted) {
      throw new AppError(
        409,
        "PASSENGER_ALREADY_ACCEPTED",
        "The student already has an accepted ride for this outing",
      );
    }
    const accepted = await tx.carpoolRequest.updateMany({
      where: { studentId: passengerStudentId, rideId, requestStatus: "pending" },
      data: { requestStatus: "accepted" },
    });
    if (accepted.count !== 1) {
      throw new AppError(409, "RIDE_REQUEST_STATE_CONFLICT", "Only pending requests can be accepted");
    }
    await tx.carpoolRequest.updateMany({
      where: {
        studentId: passengerStudentId,
        rideId: { not: rideId },
        requestStatus: "pending",
        ride: { outingId },
      },
      data: {
        requestStatus: "cancelled",
        passengerContactConsent: false,
        driverContactConsent: false,
      },
    });
    return {
      rideId: String(rideId),
      studentId: String(passengerStudentId),
      requestStatus: "accepted",
    };
  });
}

export async function rejectSeatRequest(
  driverStudentId: number,
  outingId: number,
  rideId: number,
  passengerStudentId: number,
) {
  await outingMembershipFrom(prisma, driverStudentId, outingId);
  const ride = await rideFrom(prisma, outingId, rideId);
  requireDriver(ride.driverStudentId, driverStudentId);
  requireOpenFutureRide(ride.rideStatus, ride.departureAt);
  const updated = await prisma.carpoolRequest.updateMany({
    where: { studentId: passengerStudentId, rideId, requestStatus: "pending" },
    data: {
      requestStatus: "rejected",
      passengerContactConsent: false,
      driverContactConsent: false,
    },
  });
  if (updated.count !== 1) {
    throw new AppError(409, "RIDE_REQUEST_STATE_CONFLICT", "Only pending requests can be rejected");
  }
  return {
    rideId: String(rideId),
    studentId: String(passengerStudentId),
    requestStatus: "rejected",
  };
}

export async function setPassengerContactConsent(
  passengerStudentId: number,
  outingId: number,
  rideId: number,
  consent: boolean,
) {
  await outingMembershipFrom(prisma, passengerStudentId, outingId);
  const request = await prisma.carpoolRequest.findUnique({
    where: { studentId_rideId: { studentId: passengerStudentId, rideId } },
    select: {
      requestStatus: true,
      driverContactConsent: true,
      ride: {
        select: {
          outingId: true,
          rideStatus: true,
          driver: { select: { user: { select: { contact: true } } } },
        },
      },
    },
  });
  if (!request || request.ride.outingId !== outingId) {
    throw new AppError(404, "RIDE_REQUEST_NOT_FOUND", "Ride request does not exist");
  }
  if (request.requestStatus !== "accepted" || request.ride.rideStatus === "cancelled") {
    throw new AppError(
      409,
      "RIDE_REQUEST_STATE_CONFLICT",
      "Contact consent requires an accepted request on an active ride",
    );
  }
  await prisma.carpoolRequest.update({
    where: { studentId_rideId: { studentId: passengerStudentId, rideId } },
    data: { passengerContactConsent: consent },
  });
  return {
    rideId: String(rideId),
    passengerContactConsent: consent,
    driverContactConsent: request.driverContactConsent,
    driverContact:
      consent && request.driverContactConsent
        ? request.ride.driver.user.contact
        : null,
  };
}

export async function setDriverContactConsent(
  driverStudentId: number,
  outingId: number,
  rideId: number,
  passengerStudentId: number,
  consent: boolean,
) {
  await outingMembershipFrom(prisma, driverStudentId, outingId);
  const ride = await rideFrom(prisma, outingId, rideId);
  requireDriver(ride.driverStudentId, driverStudentId);
  if (ride.rideStatus === "cancelled") {
    throw new AppError(409, "RIDE_STATE_CONFLICT", "A cancelled ride cannot share contacts");
  }
  const request = await prisma.carpoolRequest.findUnique({
    where: { studentId_rideId: { studentId: passengerStudentId, rideId } },
    select: {
      requestStatus: true,
      passengerContactConsent: true,
      student: { select: { user: { select: { contact: true } } } },
    },
  });
  if (!request) {
    throw new AppError(404, "RIDE_REQUEST_NOT_FOUND", "Ride request does not exist");
  }
  if (request.requestStatus !== "accepted") {
    throw new AppError(
      409,
      "RIDE_REQUEST_STATE_CONFLICT",
      "Contact consent requires an accepted request",
    );
  }
  await prisma.carpoolRequest.update({
    where: { studentId_rideId: { studentId: passengerStudentId, rideId } },
    data: { driverContactConsent: consent },
  });
  return {
    rideId: String(rideId),
    studentId: String(passengerStudentId),
    passengerContactConsent: request.passengerContactConsent,
    driverContactConsent: consent,
    passengerContact:
      consent && request.passengerContactConsent
        ? request.student.user.contact
        : null,
  };
}

export async function cancelStudentCarpoolForOuting(
  client: Prisma.TransactionClient,
  studentId: number,
  outingId: number,
): Promise<void> {
  const drivenRides = await client.carpoolRide.findMany({
    where: { driverStudentId: studentId, outingId, rideStatus: { not: "cancelled" } },
    select: { rideId: true },
  });
  const rideIds = drivenRides.map((ride) => ride.rideId);
  if (rideIds.length > 0) {
    await client.carpoolRide.updateMany({
      where: { rideId: { in: rideIds } },
      data: { rideStatus: "cancelled" },
    });
    await client.carpoolRequest.updateMany({
      where: { rideId: { in: rideIds }, requestStatus: { in: ["pending", "accepted"] } },
      data: {
        requestStatus: "cancelled",
        passengerContactConsent: false,
        driverContactConsent: false,
      },
    });
  }
  await client.carpoolRequest.updateMany({
    where: {
      studentId,
      requestStatus: { in: ["pending", "accepted"] },
      ride: { outingId },
    },
    data: {
      requestStatus: "cancelled",
      passengerContactConsent: false,
      driverContactConsent: false,
    },
  });
}

export async function listCarpoolNotifications(studentId: number) {
  const now = new Date();
  const [rides, requests, departures] = await Promise.all([
    prisma.carpoolRide.findMany({
      where: {
        driverStudentId: { not: studentId },
        rideStatus: { not: "cancelled" },
        driver: { user: { deletedAt: null } },
        outing: {
          removedAt: null,
          status: "open",
          endAt: { gt: now },
          OR: [
            { hostStudentId: studentId },
            { participations: { some: { studentId, joinStatus: "accepted" } } },
          ],
        },
      },
      orderBy: [{ createdAt: "desc" }, { rideId: "desc" }],
      take: 50,
      select: {
        rideId: true,
        createdAt: true,
        departureArea: true,
        driver: { select: { user: { select: { fullName: true } } } },
        outing: { select: { outingId: true, title: true } },
      },
    }),
    prisma.carpoolRequest.findMany({
      where: {
        requestStatus: "pending",
        student: { user: { deletedAt: null } },
        ride: {
          driverStudentId: studentId,
          rideStatus: { not: "cancelled" },
          outing: { removedAt: null, status: "open", endAt: { gt: now } },
        },
      },
      orderBy: [{ requestedAt: "desc" }, { studentId: "desc" }],
      take: 50,
      select: {
        studentId: true,
        requestedAt: true,
        student: { select: { user: { select: { fullName: true } } } },
        ride: {
          select: {
            rideId: true,
            departureArea: true,
            outing: { select: { outingId: true, title: true } },
          },
        },
      },
    }),
    prisma.carpoolRequest.findMany({
      where: {
        leftAt: { not: null },
        student: { user: { deletedAt: null } },
        ride: {
          driverStudentId: studentId,
          outing: { removedAt: null },
        },
      },
      orderBy: [{ leftAt: "desc" }, { studentId: "desc" }],
      take: 50,
      select: {
        studentId: true,
        leftAt: true,
        student: { select: { user: { select: { fullName: true } } } },
        ride: {
          select: {
            rideId: true,
            departureArea: true,
            outing: { select: { outingId: true, title: true } },
          },
        },
      },
    }),
  ]);

  const notifications = [
    ...rides.map((ride) => ({
      id: `carpool-ride:${ride.rideId}:offered`,
      kind: "carpool_ride_offered" as const,
      title: "New carpool ride",
      detail: `${ride.driver.user.fullName} offered a ride for ${ride.outing.title} from ${ride.departureArea}`,
      href: `/student/outings/${ride.outing.outingId}/carpool`,
      date: ride.createdAt.toISOString(),
    })),
    ...requests.map((request) => ({
      id: `carpool-request:${request.ride.rideId}:${request.studentId}:${request.requestedAt.toISOString()}`,
      kind: "carpool_request" as const,
      title: "New carpool request",
      detail: `${request.student.user.fullName} wants to join your ride for ${request.ride.outing.title}`,
      href: `/student/outings/${request.ride.outing.outingId}/carpool`,
      date: request.requestedAt.toISOString(),
    })),
    ...departures.map((departure) => ({
      id: `carpool-left:${departure.ride.rideId}:${departure.studentId}:${departure.leftAt!.toISOString()}`,
      kind: "carpool_left" as const,
      title: "Passenger left your carpool",
      detail: `${departure.student.user.fullName} left your ride for ${departure.ride.outing.title}`,
      href: `/student/outings/${departure.ride.outing.outingId}/carpool`,
      date: departure.leftAt!.toISOString(),
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  return notifications;
}
