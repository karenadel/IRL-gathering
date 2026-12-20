import type { Prisma } from "../../../generated/prisma/client";

/** Preserve which passengers had accepted seats before cancelling requests. */
export function cancelRideRequestWrites(
  client: Pick<Prisma.TransactionClient, "carpoolRequest">,
  where: Prisma.CarpoolRequestWhereInput,
  cancelledAt = new Date(),
) {
  const data = { requestStatus: "cancelled", passengerContactConsent: false, driverContactConsent: false };
  return [
    client.carpoolRequest.updateMany({
      where: { AND: [where, { requestStatus: "accepted" }] },
      data: { ...data, rideCancelledAt: cancelledAt },
    }),
    client.carpoolRequest.updateMany({
      where: { AND: [where, { requestStatus: "pending" }] }, data,
    }),
  ];
}
