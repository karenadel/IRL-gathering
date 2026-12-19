import { randomBytes } from "node:crypto";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import { hashPassword } from "../auth/password";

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
  // A random tombstone frees the original email without allowing the old
  // password to authenticate, even if somebody guesses the tombstone address.
  const tombstoneEmail = `deleted-${targetId}-${randomBytes(12).toString("hex")}@irlg.invalid`;
  const unusablePasswordHash = await hashPassword(randomBytes(32).toString("hex"));
  await prisma.$transaction(async (tx) => {
    if (actorId === targetId) {
      throw new AppError(403, "ACCOUNT_DELETION_FORBIDDEN", "You cannot delete your own account");
    }
    // Refuse obvious violations before taking row locks. Otherwise a regular
    // admin targeting the absolute admin could hold the absolute admin's row
    // while the absolute admin's own request holds the regular admin's row,
    // ending in a deadlock instead of the intended 403. Everything below is
    // re-checked under lock, so this is only an ordering optimization.
    const [preliminaryActor, preliminaryTarget] = await Promise.all([
      tx.user.findUnique({
        where: { userId: actorId },
        select: {
          role: true,
          accountState: true,
          deletedAt: true,
          administrator: { select: { isAbsolute: true } },
        },
      }),
      tx.user.findUnique({
        where: { userId: targetId },
        select: {
          role: true,
          administrator: { select: { isAbsolute: true } },
        },
      }),
    ]);
    if (!preliminaryActor || !preliminaryTarget) {
      throw new AppError(404, "USER_NOT_FOUND", "Account not found");
    }
    if (
      preliminaryActor.role !== "administrator" ||
      preliminaryActor.accountState !== "active" ||
      preliminaryActor.deletedAt ||
      !preliminaryActor.administrator
    ) {
      throw new AppError(403, "ROLE_FORBIDDEN", "An active administrator is required");
    }
    if (!deletionPermission(
      actorId,
      preliminaryActor.administrator.isAbsolute,
      targetId,
      preliminaryTarget.role,
      preliminaryTarget.administrator?.isAbsolute ?? false,
    )) {
      throw new AppError(403, "ACCOUNT_DELETION_FORBIDDEN", "This account cannot be deleted");
    }

    // Lock the target first, matching sanction revocation, so the two cannot
    // deadlock. FOR NO KEY UPDATE still serializes with login's FOR UPDATE but
    // does not conflict with the FK key-share locks other inserts take on the
    // actor row (e.g. a sanction or block referencing the deleting admin).
    const lockedTarget = await tx.$queryRaw<{ userId: number }[]>`
      SELECT "userId" FROM "User"
      WHERE "userId" = ${targetId}
      FOR NO KEY UPDATE
    `;
    if (lockedTarget.length !== 1) {
      throw new AppError(404, "USER_NOT_FOUND", "Account not found");
    }
    const lockedActor = await tx.$queryRaw<{ userId: number }[]>`
      SELECT "userId" FROM "User"
      WHERE "userId" = ${actorId}
      FOR NO KEY UPDATE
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
      select: { role: true, email: true, deletedAt: true, administrator: { select: { isAbsolute: true } } },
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

    const deletedAt = new Date();
    const changed = await tx.user.updateMany({
      where: { userId: targetId, deletedAt: null },
      data: {
        deletedAt, deletedByAdminId: actorId, accountState: "deactivated",
        email: tombstoneEmail, fullName: "Deleted user", contact: "",
        gender: "redacted", profilePhotoUrl: null,
        passwordHash: unusablePasswordHash, emailVerifiedAt: null,
        deactivationReason: null,
      },
    });
    if (changed.count !== 1) {
      throw new AppError(409, "ACCOUNT_ALREADY_DELETED", "Account was already deleted");
    }
    await tx.$executeRaw`
      UPDATE "Session" SET "revokedAt" = clock_timestamp()
      WHERE "userId" = ${targetId} AND "revokedAt" IS NULL
    `;
    await tx.passwordReset.deleteMany({ where: { userId: targetId } });
    await tx.emailVerification.deleteMany({ where: { userId: targetId } });
    await tx.staffInvitation.updateMany({
      where: {
        status: "pending",
        OR: [{ invitedUserId: targetId }, { invitedByAdminId: targetId }],
      },
      data: { status: "revoked", decidedAt: deletedAt },
    });
    await tx.staffSignupInvitation.updateMany({
      where: { email: target.email, status: "pending" },
      data: { status: "revoked" },
    });
    await tx.staffSignupInvitation.updateMany({
      where: { invitedByAdminId: targetId, status: "pending" },
      data: { status: "revoked" },
    });
    await tx.staffSignupInvitation.updateMany({
      where: { email: target.email },
      data: { email: tombstoneEmail },
    });
    // Role changes retain earlier Student/Organizer subtype rows and history.
    // Clean those records even when the current User.role is a staff role.
    await tx.student.updateMany({
      where: { userId: targetId },
      data: { academicYear: 0, budgetPreference: null },
    });
    await tx.studentInterest.deleteMany({ where: { studentId: targetId } });
    await tx.savedOuting.deleteMany({ where: { studentId: targetId } });
    await tx.savedAnnouncement.deleteMany({ where: { studentId: targetId } });
    await tx.participation.updateMany({
      where: { studentId: targetId },
      data: { studentContactConsent: false, hostContactConsent: false },
    });
    await tx.carpoolRequest.updateMany({
      where: { studentId: targetId },
      data: { passengerContactConsent: false, driverContactConsent: false },
    });
    // A photo-only Memory must retain a note to satisfy Memory_content_check.
    await tx.$executeRaw`
      UPDATE "Memory"
      SET "note" = CASE WHEN nullif(btrim("note"), '') IS NULL
        THEN 'Image removed with deleted account' ELSE "note" END,
        "photoUrl" = NULL
      WHERE "studentId" = ${targetId} AND "photoUrl" IS NOT NULL
    `;
    await tx.outing.updateMany({
      where: { hostStudentId: targetId }, data: { imageUrl: null },
    });
    await tx.organization.updateMany({
      where: { organizerId: targetId },
      data: { contactEmail: null, contactPhone: null },
    });
    await tx.notificationRead.deleteMany({ where: { userId: targetId } });
    await tx.userBlock.deleteMany({
      where: { OR: [{ blockingUserId: targetId }, { blockedUserId: targetId }] },
    });
  });
}
