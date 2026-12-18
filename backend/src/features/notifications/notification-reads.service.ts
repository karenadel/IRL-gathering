import { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../config/prisma";
import type { notificationReadsFrom } from "./notification-reads.validation";

type ReadRow = { notificationId: string; readAt: Date };
const response = (userId: number, rows: ReadRow[]) => ({
  userId: String(userId),
  read: Object.fromEntries(rows.map(row => [row.notificationId, row.readAt.getTime()])),
  serverNow: Date.now(),
});
export async function getNotificationReads(userId: number) {
  return response(userId, await prisma.notificationRead.findMany({
    where: { userId }, select: { notificationId: true, readAt: true },
  }));
}
export async function setNotificationReads(userId: number, reads: ReturnType<typeof notificationReadsFrom>) {
  const rows = await prisma.$queryRaw<ReadRow[]>(Prisma.sql`
    INSERT INTO "NotificationRead" ("userId", "notificationId", "readAt")
    VALUES ${Prisma.join(reads.map(row => Prisma.sql`(${userId}, ${row.id}, ${row.readAt})`))}
    ON CONFLICT ("userId", "notificationId") DO UPDATE
    SET "readAt" = LEAST("NotificationRead"."readAt", EXCLUDED."readAt")
    RETURNING "notificationId", "readAt"
  `);
  return response(userId, rows);
}
