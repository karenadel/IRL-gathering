import { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../config/prisma";
import type {
  OutingActivityReportQuery,
  ParticipationReportQuery,
} from "./reporting.validation";

type NumericValue = number | bigint | Prisma.Decimal | null;

type StatisticsRow = {
  completedOutings: NumericValue;
  confirmedAttendances: NumericValue;
  averageAttendancePerCompletedOuting: NumericValue;
  averageOutingBudget: NumericValue;
  totalAcceptedCarpoolPassengers: NumericValue;
  attendanceRate: NumericValue;
  pendingParticipationRequests: NumericValue;
  averageCapacityUtilization: NumericValue;
};

type ParticipationRow = {
  outingId: number;
  outingTitle: string;
  outingDate: Date;
  studentId: number;
  studentName: string;
  requestedAt: Date;
  joinStatus: string;
  attendanceStatus: string;
};

type OutingActivityRow = {
  outingId: number;
  outingTitle: string;
  hostId: number;
  hostName: string;
  interestId: number;
  interestName: string;
  venueId: number;
  venueName: string;
  outingDate: Date;
  budgetPerPerson: NumericValue;
  capacity: number;
  acceptedParticipants: number;
  confirmedAttendances: number;
  status: string;
};

function numberFrom(value: NumericValue): number {
  return value === null ? 0 : Number(value);
}

function pagination(page: number, pageSize: number, totalItems: number) {
  return {
    page,
    pageSize,
    totalItems,
    totalPages: Math.ceil(totalItems / pageSize),
  };
}

function dateConditions(
  from: Date | undefined,
  to: Date | undefined,
  column: Prisma.Sql,
) {
  return [
    ...(from ? [Prisma.sql`${column} >= ${from}`] : []),
    ...(to ? [Prisma.sql`${column} <= ${to}`] : []),
  ];
}

export async function getOutingStatistics() {
  const rows = await prisma.$queryRaw<StatisticsRow[]>`
    SELECT
      (SELECT COUNT(*)::integer
       FROM "Outing"
       WHERE "status" = 'completed') AS "completedOutings",
      (SELECT COUNT(*)::integer
       FROM "Participation"
       WHERE "attendanceStatus" = 'attended') AS "confirmedAttendances",
      COALESCE((
        SELECT ROUND(
          COUNT(*) FILTER (WHERE p."attendanceStatus" = 'attended')::numeric
          / NULLIF(COUNT(DISTINCT o."outingId"), 0),
          2
        )
        FROM "Outing" o
        LEFT JOIN "Participation" p ON p."outingId" = o."outingId"
        WHERE o."status" = 'completed'
      ), 0) AS "averageAttendancePerCompletedOuting",
      COALESCE((
        SELECT ROUND(AVG("budgetPerPerson"), 2)
        FROM "Outing"
        WHERE "status" <> 'cancelled'
          AND "budgetPerPerson" IS NOT NULL
      ), 0) AS "averageOutingBudget",
      (SELECT COUNT(*)::integer
       FROM "CarpoolRequest" request
       JOIN "CarpoolRide" ride ON ride."rideId" = request."rideId"
       WHERE request."requestStatus" = 'accepted'
         AND ride."rideStatus" <> 'cancelled') AS "totalAcceptedCarpoolPassengers",
      COALESCE((
        SELECT ROUND(
          COUNT(*) FILTER (
            WHERE p."joinStatus" = 'accepted'
              AND p."attendanceStatus" = 'attended'
          )::numeric * 100
          / NULLIF(COUNT(*) FILTER (WHERE p."joinStatus" = 'accepted'), 0),
          2
        )
        FROM "Participation" p
        JOIN "Outing" o ON o."outingId" = p."outingId"
        WHERE o."status" = 'completed'
      ), 0) AS "attendanceRate",
      (SELECT COUNT(*)::integer
       FROM "Participation" p
       JOIN "Outing" o ON o."outingId" = p."outingId"
       WHERE p."joinStatus" = 'pending'
         AND o."status" = 'open'
         AND o."startAt" > CURRENT_TIMESTAMP) AS "pendingParticipationRequests",
      COALESCE((
        SELECT ROUND(AVG(
          accepted."count"::numeric * 100 / NULLIF(o."capacity", 0)
        ), 2)
        FROM "Outing" o
        LEFT JOIN LATERAL (
          SELECT COUNT(*)::integer AS "count"
          FROM "Participation" p
          WHERE p."outingId" = o."outingId"
            AND p."joinStatus" = 'accepted'
        ) accepted ON true
        WHERE o."status" <> 'cancelled'
      ), 0) AS "averageCapacityUtilization"
  `;

  const row = rows[0];
  return {
    completedOutings: numberFrom(row?.completedOutings ?? 0),
    confirmedAttendances: numberFrom(row?.confirmedAttendances ?? 0),
    averageAttendancePerCompletedOuting: numberFrom(
      row?.averageAttendancePerCompletedOuting ?? 0,
    ),
    averageOutingBudget: numberFrom(row?.averageOutingBudget ?? 0),
    totalAcceptedCarpoolPassengers: numberFrom(
      row?.totalAcceptedCarpoolPassengers ?? 0,
    ),
    attendanceRate: numberFrom(row?.attendanceRate ?? 0),
    pendingParticipationRequests: numberFrom(
      row?.pendingParticipationRequests ?? 0,
    ),
    averageCapacityUtilization: numberFrom(
      row?.averageCapacityUtilization ?? 0,
    ),
  };
}

export async function getParticipationReport(
  query: ParticipationReportQuery,
) {
  const conditions: Prisma.Sql[] = [
    ...dateConditions(query.from, query.to, Prisma.sql`o."startAt"`),
    ...(query.joinStatus !== "all"
      ? [Prisma.sql`p."joinStatus" = ${query.joinStatus}`]
      : []),
    ...(query.attendanceStatus !== "all"
      ? [Prisma.sql`p."attendanceStatus" = ${query.attendanceStatus}`]
      : []),
  ];
  const where =
    conditions.length === 0
      ? Prisma.empty
      : Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`;
  const direction = Prisma.raw(query.order.toUpperCase());
  const orderBy =
    query.groupBy === "outing"
      ? query.sortBy === "student"
        ? Prisma.sql`o."title" ASC, o."outingId" ASC, u."fullName" ${direction}`
        : Prisma.sql`o."startAt" ${direction}, o."outingId" ASC, u."fullName" ASC`
      : query.sortBy === "student"
        ? Prisma.sql`u."fullName" ${direction}, p."studentId" ASC`
        : Prisma.sql`o."startAt" ${direction}, o."outingId" ASC`;
  const offset = (query.page - 1) * query.limit;

  const [countRows, rows] = await prisma.$transaction([
    prisma.$queryRaw<Array<{ total: number }>>`
      SELECT COUNT(*)::integer AS "total"
      FROM "Participation" p
      JOIN "Outing" o ON o."outingId" = p."outingId"
      JOIN "Student" s ON s."userId" = p."studentId"
      JOIN "User" u ON u."userId" = s."userId"
      ${where}
    `,
    prisma.$queryRaw<ParticipationRow[]>`
      SELECT
        o."outingId" AS "outingId",
        o."title" AS "outingTitle",
        o."startAt" AS "outingDate",
        p."studentId" AS "studentId",
        u."fullName" AS "studentName",
        p."requestedAt" AS "requestedAt",
        p."joinStatus" AS "joinStatus",
        p."attendanceStatus" AS "attendanceStatus"
      FROM "Participation" p
      JOIN "Outing" o ON o."outingId" = p."outingId"
      JOIN "Student" s ON s."userId" = p."studentId"
      JOIN "User" u ON u."userId" = s."userId"
      ${where}
      ORDER BY ${orderBy}
      LIMIT ${query.limit}
      OFFSET ${offset}
    `,
  ]);
  const totalItems = Number(countRows[0]?.total ?? 0);

  return {
    groupBy: query.groupBy,
    rows: rows.map((row) => ({
      outingId: String(row.outingId),
      outingTitle: row.outingTitle,
      outingDate: row.outingDate,
      studentId: String(row.studentId),
      studentName: row.studentName,
      requestedAt: row.requestedAt,
      joinStatus: row.joinStatus,
      attendanceStatus: row.attendanceStatus,
    })),
    pagination: pagination(query.page, query.limit, totalItems),
  };
}

export async function getOutingActivityReport(
  query: OutingActivityReportQuery,
) {
  const conditions: Prisma.Sql[] = [
    ...dateConditions(query.from, query.to, Prisma.sql`o."startAt"`),
    ...(query.interestId
      ? [Prisma.sql`o."interestId" = ${query.interestId}`]
      : []),
    ...(query.status !== "all"
      ? [Prisma.sql`o."status" = ${query.status}`]
      : []),
  ];
  const where =
    conditions.length === 0
      ? Prisma.empty
      : Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}`;
  const direction = Prisma.raw(query.order.toUpperCase());
  const grouping =
    query.groupBy === "interest"
      ? Prisma.sql`i."interestName" ASC, i."interestId" ASC,`
      : Prisma.empty;
  const sorting =
    query.sortBy === "attendance"
      ? Prisma.sql`"confirmedAttendances" ${direction}`
      : Prisma.sql`o."startAt" ${direction}`;
  const offset = (query.page - 1) * query.limit;

  const [countRows, rows] = await prisma.$transaction([
    prisma.$queryRaw<Array<{ total: number }>>`
      SELECT COUNT(*)::integer AS "total"
      FROM "Outing" o
      ${where}
    `,
    prisma.$queryRaw<OutingActivityRow[]>`
      SELECT
        o."outingId" AS "outingId",
        o."title" AS "outingTitle",
        o."hostStudentId" AS "hostId",
        host_user."fullName" AS "hostName",
        o."interestId" AS "interestId",
        i."interestName" AS "interestName",
        o."venueId" AS "venueId",
        v."venueName" AS "venueName",
        o."startAt" AS "outingDate",
        o."budgetPerPerson" AS "budgetPerPerson",
        o."capacity" AS "capacity",
        COUNT(p."studentId") FILTER (
          WHERE p."joinStatus" = 'accepted'
        )::integer AS "acceptedParticipants",
        COUNT(p."studentId") FILTER (
          WHERE p."attendanceStatus" = 'attended'
        )::integer AS "confirmedAttendances",
        o."status" AS "status"
      FROM "Outing" o
      JOIN "Student" host ON host."userId" = o."hostStudentId"
      JOIN "User" host_user ON host_user."userId" = host."userId"
      JOIN "Interest" i ON i."interestId" = o."interestId"
      JOIN "Venue" v ON v."venueId" = o."venueId"
      LEFT JOIN "Participation" p ON p."outingId" = o."outingId"
      ${where}
      GROUP BY
        o."outingId",
        host_user."fullName",
        i."interestId",
        i."interestName",
        v."venueId",
        v."venueName"
      ORDER BY ${grouping} ${sorting}, o."outingId" ASC
      LIMIT ${query.limit}
      OFFSET ${offset}
    `,
  ]);
  const totalItems = Number(countRows[0]?.total ?? 0);

  return {
    groupBy: query.groupBy,
    rows: rows.map((row) => ({
      outingId: String(row.outingId),
      outingTitle: row.outingTitle,
      hostId: String(row.hostId),
      hostName: row.hostName,
      interestId: String(row.interestId),
      interestName: row.interestName,
      venueId: String(row.venueId),
      venueName: row.venueName,
      outingDate: row.outingDate,
      budgetPerPerson:
        row.budgetPerPerson === null ? null : Number(row.budgetPerPerson),
      capacity: row.capacity,
      acceptedParticipants: row.acceptedParticipants,
      confirmedAttendances: row.confirmedAttendances,
      status: row.status,
    })),
    pagination: pagination(query.page, query.limit, totalItems),
  };
}
