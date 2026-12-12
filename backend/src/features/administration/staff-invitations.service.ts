import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";

const INVITABLE_ROLES = ["student", "organizer", "moderator"] as const;
const PROPOSED_ROLES = ["moderator", "administrator"] as const;
type ProposedRole = (typeof PROPOSED_ROLES)[number];
type InvitationStatus = "pending" | "accepted" | "declined" | "revoked";

export function invitationIdFrom(value: unknown): number {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    throw new AppError(400, "VALIDATION_ERROR", "Invalid invitation ID");
  }
  const id = Number(value);
  if (!Number.isSafeInteger(id)) throw new AppError(400, "VALIDATION_ERROR", "Invalid invitation ID");
  return id;
}

export function invitationInputFrom(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
    Object.keys(value).some((key) => !["userId", "proposedRole"].includes(key))) {
    throw new AppError(400, "VALIDATION_ERROR", "Only userId and proposedRole are allowed");
  }
  const body = value as Record<string, unknown>;
  if (!Number.isInteger(body.userId) || (body.userId as number) < 1) {
    throw new AppError(400, "VALIDATION_ERROR", "userId must be a positive integer");
  }
  if (typeof body.proposedRole !== "string" ||
    !PROPOSED_ROLES.includes(body.proposedRole as ProposedRole)) {
    throw new AppError(400, "VALIDATION_ERROR", `proposedRole must be one of: ${PROPOSED_ROLES.join(", ")}`);
  }
  return { userId: body.userId as number, proposedRole: body.proposedRole as ProposedRole };
}

export function invitationStatusFilter(value: unknown): InvitationStatus | "all" {
  const status = value ?? "pending";
  if (typeof status !== "string" ||
    !["pending", "accepted", "declined", "revoked", "all"].includes(status)) {
    throw new AppError(400, "VALIDATION_ERROR", "Invalid invitation status filter");
  }
  return status as InvitationStatus | "all";
}

function isForeignKeyViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error &&
    (error.code === "P2003" || error.code === "23503");
}

function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error &&
    (error.code === "P2002" || error.code === "23505");
}

const invitationView = (invitation: {
  invitationId: number;
  proposedRole: string;
  previousRole: string;
  status: string;
  createdAt: Date;
  decidedAt: Date | null;
  invitedUser: { userId: number; fullName: string; email: string; role: string };
  invitedByAdmin: { userId: number; fullName: string };
}) => ({
  id: String(invitation.invitationId),
  proposedRole: invitation.proposedRole,
  previousRole: invitation.previousRole,
  status: invitation.status,
  createdAt: invitation.createdAt,
  decidedAt: invitation.decidedAt,
  invitedUser: {
    id: String(invitation.invitedUser.userId),
    fullName: invitation.invitedUser.fullName,
    email: invitation.invitedUser.email,
    role: invitation.invitedUser.role,
  },
  invitedBy: { id: String(invitation.invitedByAdmin.userId), fullName: invitation.invitedByAdmin.fullName },
});

const invitationInclude = {
  invitedUser: { select: { userId: true, fullName: true, email: true, role: true } },
  invitedByAdmin: { select: { userId: true, fullName: true } },
} as const;

export async function issueInvitation(auth: AuthContext, input: ReturnType<typeof invitationInputFrom>) {
  const target = await prisma.user.findUnique({
    where: { userId: input.userId },
    select: {
      userId: true, role: true, emailVerifiedAt: true, accountState: true, deletedAt: true,
    },
  });
  if (!target) throw new AppError(404, "USER_NOT_FOUND", "Account not found");
  if (!INVITABLE_ROLES.includes(target.role as (typeof INVITABLE_ROLES)[number])) {
    throw new AppError(409, "ROLE_NOT_INVITABLE", "Only a student, organizer or moderator can be invited");
  }
  if (!target.emailVerifiedAt || target.deletedAt || target.accountState !== "active") {
    throw new AppError(409, "ACCOUNT_NOT_INVITABLE", "The account must be verified and active");
  }
  if (target.role === input.proposedRole) {
    throw new AppError(400, "ROLE_UNCHANGED", "The proposed role matches the current role");
  }

  try {
    const invitation = await prisma.staffInvitation.create({
      data: {
        invitedUserId: target.userId,
        invitedByAdminId: auth.user.userId,
        proposedRole: input.proposedRole,
        previousRole: target.role,
      },
      include: invitationInclude,
    });
    return invitationView(invitation);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(409, "INVITATION_EXISTS", "This account already has a pending invitation");
    }
    throw error;
  }
}

export async function listInvitations(status: ReturnType<typeof invitationStatusFilter>) {
  const invitations = await prisma.staffInvitation.findMany({
    where: status === "all" ? {} : { status },
    orderBy: [{ createdAt: "desc" }, { invitationId: "desc" }],
    take: 100,
    include: invitationInclude,
  });
  return invitations.map(invitationView);
}

export async function listMyInvitations(auth: AuthContext) {
  const invitations = await prisma.staffInvitation.findMany({
    where: { invitedUserId: auth.user.userId, status: "pending" },
    orderBy: { createdAt: "desc" },
    include: invitationInclude,
  });
  return invitations.map(invitationView);
}

export async function revokeInvitation(auth: AuthContext, invitationId: number) {
  const changed = await prisma.staffInvitation.updateMany({
    where: { invitationId, status: "pending" },
    data: { status: "revoked", decidedAt: new Date() },
  });
  if (changed.count === 0) {
    const invitation = await prisma.staffInvitation.findUnique({
      where: { invitationId }, select: { status: true },
    });
    if (!invitation) throw new AppError(404, "INVITATION_NOT_FOUND", "Invitation not found");
    throw new AppError(409, "INVITATION_NOT_PENDING", "Only a pending invitation can be revoked");
  }
  return { id: String(invitationId), status: "revoked" };
}

export async function declineInvitation(auth: AuthContext, invitationId: number) {
  const changed = await prisma.staffInvitation.updateMany({
    where: { invitationId, invitedUserId: auth.user.userId, status: "pending" },
    data: { status: "declined", decidedAt: new Date() },
  });
  if (changed.count === 0) {
    const invitation = await prisma.staffInvitation.findUnique({
      where: { invitationId }, select: { invitedUserId: true, status: true },
    });
    if (!invitation || invitation.invitedUserId !== auth.user.userId) {
      throw new AppError(404, "INVITATION_NOT_FOUND", "Invitation not found");
    }
    throw new AppError(409, "INVITATION_NOT_PENDING", "Invitation is no longer pending");
  }
  return { id: String(invitationId), status: "declined" };
}

/**
 * Accepting changes one active role. The database's exactly-one-subtype
 * constraint means old subtype rows can only be removed when no historical
 * activity references them; otherwise the transaction safely reports a
 * conflict and leaves the account and invitation unchanged.
 */
export async function acceptInvitation(auth: AuthContext, invitationId: number) {
  const userId = auth.user.userId;
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.staffInvitation.updateMany({
      where: { invitationId, invitedUserId: userId, status: "pending" },
      data: { status: "accepted", decidedAt: new Date() },
    });
    if (claimed.count === 0) {
      const existing = await tx.staffInvitation.findUnique({
        where: { invitationId }, select: { invitedUserId: true },
      });
      if (!existing || existing.invitedUserId !== userId) {
        throw new AppError(404, "INVITATION_NOT_FOUND", "Invitation not found");
      }
      throw new AppError(409, "INVITATION_NOT_PENDING", "Invitation is no longer pending");
    }

    // Match auth/subtype locking order: the User row is locked before its
    // subtype row is replaced, so a concurrent role mutation serializes here.
    await tx.$queryRaw`SELECT "userId" FROM "User" WHERE "userId" = ${userId}::integer FOR UPDATE`;
    const invitation = await tx.staffInvitation.findUniqueOrThrow({
      where: { invitationId },
      select: { proposedRole: true, previousRole: true, invitedByAdminId: true },
    });
    const user = await tx.user.findUniqueOrThrow({
      where: { userId },
      select: { role: true, emailVerifiedAt: true, accountState: true, deletedAt: true },
    });
    if (!user.emailVerifiedAt || user.deletedAt || user.accountState !== "active") {
      throw new AppError(409, "ACCOUNT_NOT_ELIGIBLE", "The account must be verified and active");
    }
    if (user.role !== invitation.previousRole) {
      throw new AppError(409, "ROLE_CHANGED", "Your role changed after the invitation was issued");
    }
    if (!PROPOSED_ROLES.includes(invitation.proposedRole as ProposedRole)) {
      throw new AppError(409, "ROLE_NOT_INVITABLE", "This invitation has an unsupported role");
    }

    try {
      if (user.role === "student") {
        await tx.student.delete({ where: { userId } });
      } else if (user.role === "organizer") {
        await tx.organizer.delete({ where: { userId } });
      } else if (user.role === "moderator") {
        await tx.moderator.delete({ where: { userId } });
      } else {
        throw new AppError(409, "ROLE_NOT_INVITABLE", "Administrator accounts cannot accept invitations");
      }
    } catch (error) {
      if (error instanceof AppError) throw error;
      if (isForeignKeyViolation(error)) {
        throw new AppError(
          409,
          "ROLE_HISTORY_CONFLICT",
          "This account has activity tied to its current role; an administrator must review the role history before switching",
        );
      }
      throw error;
    }

    if (invitation.proposedRole === "moderator") {
      await tx.moderator.create({ data: {
        userId,
        createdByAdminId: invitation.invitedByAdminId,
        approvalStatus: "approved",
        decidedAt: new Date(),
        decidedByAdminId: invitation.invitedByAdminId,
      } });
    } else {
      await tx.administrator.create({ data: {
        userId,
        createdByAdminId: invitation.invitedByAdminId,
        isAbsolute: false,
      } });
    }
    await tx.user.update({ where: { userId }, data: { role: invitation.proposedRole } });
    const revoked = await tx.session.updateMany({
      where: { userId, revokedAt: null }, data: { revokedAt: new Date() },
    });
    return {
      id: String(invitationId),
      status: "accepted",
      role: invitation.proposedRole,
      revokedSessions: revoked.count,
    };
  });
}
