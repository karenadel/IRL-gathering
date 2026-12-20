import { prisma } from "../../config/prisma";
import type { AuthContext } from "../auth/middleware";
import { visibleOutingWhere } from "../outings/outings.service";

export async function listCancellationNotifications(auth: AuthContext) {
  const studentId = auth.user.userId;
  const [outings, rides] = await Promise.all([
    prisma.participation.findMany({
      where: { studentId, joinStatus: "accepted", outing: {
        ...visibleOutingWhere(auth), status: "cancelled", cancelledAt: { not: null },
      } },
      select: { outing: { select: { outingId: true, title: true, cancelledAt: true } } },
      orderBy: { outing: { cancelledAt: "desc" } }, take: 100,
    }),
    prisma.carpoolRequest.findMany({
      where: { studentId, requestStatus: "cancelled", rideCancelledAt: { not: null }, ride: {
        rideStatus: "cancelled", outing: { ...visibleOutingWhere(auth), status: { not: "cancelled" } },
      } },
      select: { rideId: true, rideCancelledAt: true, ride: { select: { outing: { select: { title: true } } } } },
      orderBy: { rideCancelledAt: "desc" }, take: 100,
    }),
  ]);
  return [
    ...outings.map(({ outing }) => ({
      id: `outing-cancelled:${outing.outingId}:${outing.cancelledAt!.toISOString()}`,
      kind: "outing_cancelled" as const, title: "Outing cancelled",
      detail: `The host cancelled ${outing.title}.`, href: null, date: outing.cancelledAt!.toISOString(),
    })),
    ...rides.map(request => ({
      id: `carpool-cancelled:${request.rideId}:${request.rideCancelledAt!.toISOString()}`,
      kind: "carpool_cancelled" as const, title: "Carpool cancelled",
      detail: `The driver cancelled your ride for ${request.ride.outing.title}.`, href: null, date: request.rideCancelledAt!.toISOString(),
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
}
