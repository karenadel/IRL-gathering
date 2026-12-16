import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";

/** Reversible account pause; never restores a soft-deleted account or an active sanction. */
export async function changeAccountState(actorId: number, targetId: number, action: "deactivate" | "activate", reason?: string) {
  return prisma.$transaction(async (tx) => {
    if (actorId === targetId) {
      throw new AppError(403, "ACCOUNT_STATE_FORBIDDEN", "You cannot change your own account state");
    }
    // Match deletion's target-then-actor order; serialize with login and sanctions.
    await tx.$queryRaw`SELECT "userId" FROM "User" WHERE "userId" = ${targetId} FOR UPDATE`;
    await tx.$queryRaw`SELECT "userId" FROM "User" WHERE "userId" = ${actorId} FOR UPDATE`;
    const [actor, target] = await Promise.all([
      tx.user.findUnique({ where: { userId: actorId }, include: { administrator: true } }),
      tx.user.findUnique({ where: { userId: targetId }, include: { administrator: true } }),
    ]);
    if (!target) throw new AppError(404, "USER_NOT_FOUND", "Account not found");
    if (!actor || actor.deletedAt || actor.accountState !== "active" ||
      actor.role !== "administrator" || !actor.administrator) {
      throw new AppError(403, "ROLE_FORBIDDEN", "An active administrator is required");
    }
    if (target.deletedAt) throw new AppError(409, "ACCOUNT_DELETED", "Deleted accounts cannot be restored");
    if (target.administrator?.isAbsolute ||
      (target.role === "administrator" && !actor.administrator.isAbsolute)) {
      throw new AppError(403, "ACCOUNT_STATE_FORBIDDEN", "This administrator cannot be changed");
    }
    const expected = action === "deactivate" ? "active" : "deactivated";
    if (target.accountState !== expected) {
      throw new AppError(409, "ACCOUNT_STATE_CONFLICT",
        action === "activate"
          ? "Only a deactivated, non-deleted account can be activated"
          : "Only an active account can be deactivated");
    }
    if (action === "deactivate" && target.role === "administrator" &&
      await tx.user.count({ where: { role: "administrator", accountState: "active", deletedAt: null } }) <= 1) {
      throw new AppError(409, "LAST_ACTIVE_ADMIN", "The last active administrator cannot be deactivated");
    }
    if (action === "activate") {
      const restriction = await tx.accountSanction.findFirst({
        where: { receivedByUserId: targetId, revokedAt: null, sanctionType: { in: ["suspension", "ban"] } },
        select: { sanctionId: true },
      });
      if (restriction) throw new AppError(409, "ACTIVE_SANCTION", "Revoke active sanctions before activation");
    }
    const state = action === "deactivate" ? "deactivated" : "active";
    await tx.user.update({ where: { userId: targetId }, data: {
      accountState: state,
      ...(action === "deactivate" ? {
        deactivationReason: reason, deactivatedAt: new Date(), deactivatedByAdminId: actorId,
      } : {}),
    } });
    if (action === "deactivate") {
      await tx.staffInvitation.updateMany({
        where: { invitedUserId: targetId, status: "pending" },
        data: { status: "revoked", decidedAt: new Date() },
      });
      await tx.$executeRaw`
        UPDATE "Session" SET "revokedAt" = clock_timestamp()
        WHERE "userId" = ${targetId} AND "revokedAt" IS NULL
      `;
    }
    return { id: String(targetId), accountState: state };
  });
}
