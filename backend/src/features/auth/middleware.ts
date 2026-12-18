import type { NextFunction, Request, RequestHandler, Response } from "express";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import { identityInclude, type UserWithIdentity } from "./identity";
import { sessionTokenFrom } from "./session";
import { sha256Hex } from "./tokens";

export type AuthContext = {
  user: UserWithIdentity;
  sessionId: number;
};

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export const requireAuth: RequestHandler = async (
  request: Request,
  _response: Response,
  next: NextFunction,
) => {
  try {
    // Several routers mounted under /api/outings and /api/admin have guards
    // before their own routes. Authentication already validated for this exact
    // Express request need not re-query the same session in later guards.
    if (request.auth) {
      next();
      return;
    }
    const token = sessionTokenFrom(request.headers.cookie);
    if (!token) {
      throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
    }

    const session = await prisma.session.findUnique({
      where: { tokenHash: sha256Hex(token) },
      include: { user: { include: identityInclude } },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt.getTime() <= Date.now() ||
      session.user.deletedAt
    ) {
      throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
    }

    if (session.user.accountState !== "active") {
      throw new AppError(403, "ACCOUNT_SUSPENDED", "This account is not active");
    }

    request.auth = { user: session.user, sessionId: session.sessionId };
    next();
  } catch (error) {
    next(error);
  }
};

export function requireRole(...roles: string[]): RequestHandler {
  return (request, _response, next) => {
    if (!request.auth) {
      next(new AppError(401, "UNAUTHENTICATED", "Authentication required"));
      return;
    }

    if (request.auth.user.role === "organizer" &&
      request.auth.user.claimedSignupInvitation?.status === "claimed" &&
      request.auth.user.receivedStaffInvitations.length > 0) {
      next(new AppError(403, "STAFF_INVITATION_PENDING", "Accept the staff invitation before using role features"));
      return;
    }
    if (!roles.includes(request.auth.user.role)) {
      next(new AppError(403, "ROLE_FORBIDDEN", "This action is not allowed for your role"));
      return;
    }

    next();
  };
}

export const requireVerifiedEmail: RequestHandler = (request, _response, next) => {
  if (!request.auth?.user.emailVerifiedAt) {
    next(new AppError(403, "EMAIL_UNVERIFIED", "Verify your email address first"));
    return;
  }

  next();
};

/** Moderation actions are available to administrators and approved moderators. */
export const requireModerationActor: RequestHandler = (request, _response, next) => {
  const user = request.auth?.user;
  if (!user) {
    next(new AppError(401, "UNAUTHENTICATED", "Authentication required"));
    return;
  }
  if (
    user.role === "administrator" ||
    (user.role === "moderator" && user.moderator?.approvalStatus === "approved")
  ) {
    next();
    return;
  }
  next(
    new AppError(
      403,
      "ROLE_FORBIDDEN",
      "Approved moderator or administrator required",
    ),
  );
};

/** Internal content requires an approved moderator, not merely the role. */
export const requireApprovedModerator: RequestHandler = (request, _response, next) => {
  const moderator = request.auth?.user.moderator;
  if (!moderator || moderator.approvalStatus !== "approved") {
    next(
      new AppError(
        403,
        "MODERATOR_APPROVAL_PENDING",
        "Moderator access is not approved yet",
      ),
    );
    return;
  }

  next();
};
