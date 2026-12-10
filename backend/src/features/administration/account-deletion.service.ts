import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";

export function deletionPermission(
  actorId: number,
  actorIsAbsolute: boolean,
  targetId: number,
  targetRole: string,
  targetIsAbsolute: boolean,
): boolean {
  if (actorId === targetId || targetIsAbsolute) return false;
  return targetRole !== "administrator" || actorIsAbsolute;
}

export async function deleteAccount(actorId: number, targetId: number): Promise<void> {
  await prisma.$transaction(async (tx) => {
    if (actorId === targetId) {
      throw new AppError(403, "ACCOUNT_DELETION_FORBIDDEN", "You cannot delete your own account");
    }
    // Lock the target first, then the actor. Sanction revocation also locks the
    // target before writing a sanction row that references the actor via FK, so
    // this order avoids a delete-vs-revoke deadlock. Stable row locks also
    // serialize concurrent deletes of the same account.
    const lockedTarget = await tx.$queryRaw<{ userId: number }[]>`
      SELECT "userId" FROM "User"
      WHERE "userId" = ${targetId}
      FOR UPDATE
    `;
    if (lockedTarget.length !== 1) {
      throw new AppError(404, "USER_NOT_FOUND", "Account not found");
    }
    const lockedActor = await tx.$queryRaw<{ userId: number }[]>`
      SELECT "userId" FROM "User"
      WHERE "userId" = ${actorId}
      FOR UPDATE
    `;
    if (lockedActor.length !== 1) {
      throw new AppError(404, "USER_NOT_FOUND", "Account not found");
    }

    const actor = await tx.user.findUniqueOrThrow({
      where: { userId: actorId },
      select: {
        role: true,
        accountState: true,
        deletedAt: true,
        administrator: { select: { isAbsolute: true } },
      },
    });
    if (
      actor.role !== "administrator" ||
      actor.accountState !== "active" ||
      actor.deletedAt ||
      !actor.administrator
    ) {
      throw new AppError(403, "ROLE_FORBIDDEN", "An active administrator is required");
    }
    // Existing installations must explicitly designate their absolute admin.
    // Do not gate non-admin deletion on that designation: D-033 allows any
    // administrator to delete a non-admin, while administrator targets are
    // already refused below unless the actor carries the absolute flag.
    const target = await tx.user.findUniqueOrThrow({
      where: { userId: targetId },
      select: { role: true, deletedAt: true, administrator: { select: { isAbsolute: true } } },
    });
    if (!deletionPermission(
      actorId,
      actor.administrator.isAbsolute,
      targetId,
      target.role,
      target.administrator?.isAbsolute ?? false,
    )) {
      throw new AppError(403, "ACCOUNT_DELETION_FORBIDDEN", "This account cannot be deleted");
    }
    if (target.deletedAt) {
      throw new AppError(409, "ACCOUNT_ALREADY_DELETED", "Account was already deleted");
    }

    const changed = await tx.user.updateMany({
      where: { userId: targetId, deletedAt: null },
      data: { deletedAt: new Date(), deletedByAdminId: actorId, accountState: "deactivated" },
    });
    if (changed.count !== 1) {
      throw new AppError(409, "ACCOUNT_ALREADY_DELETED", "Account was already deleted");
    }
    await tx.$executeRaw`
      UPDATE "Session" SET "revokedAt" = clock_timestamp()
      WHERE "userId" = ${targetId} AND "revokedAt" IS NULL
    `;
    const now = new Date();
    await tx.passwordReset.updateMany({
      where: { userId: targetId, consumedAt: null },
      data: { consumedAt: now },
    });
    await tx.emailVerification.updateMany({
      where: { userId: targetId, consumedAt: null },
      data: { consumedAt: now },
    });
  });
}
