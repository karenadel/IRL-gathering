import { Router } from "express";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireVerifiedEmail } from "../auth/middleware";

export const blocksRouter = Router();

function positiveId(value: unknown, field: string): number {
  if (typeof value !== "string" || !/^[1-9][0-9]*$/.test(value)) {
    throw new AppError(400, "VALIDATION_ERROR", `${field} must be a positive integer`);
  }
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1) {
    throw new AppError(400, "VALIDATION_ERROR", `${field} must be a positive integer`);
  }
  return id;
}

blocksRouter.get(
  "/",
  requireAuth,
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const blocks = await prisma.userBlock.findMany({
      where: { blockingUserId: auth.user.userId },
      orderBy: { blockedAt: "desc" },
      include: {
        blockedUser: {
          select: {
            userId: true,
            fullName: true,
            role: true,
            deletedAt: true,
          },
        },
      },
    });

    response.status(200).json({
      blocks: blocks.map((block) => ({
        user: {
          id: String(block.blockedUser.userId),
          fullName: block.blockedUser.deletedAt ? "Deleted account" : block.blockedUser.fullName,
          // Keep the id so the viewer can unblock; hide every other
          // identifying attribute once the account is deleted.
          role: block.blockedUser.deletedAt ? null : block.blockedUser.role,
        },
        blockedAt: block.blockedAt,
      })),
    });
  },
);

blocksRouter.put(
  "/:userId",
  requireAuth,
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const blockedUserId = positiveId(request.params.userId, "userId");
    if (blockedUserId === auth.user.userId) {
      throw new AppError(400, "SELF_BLOCK_FORBIDDEN", "You cannot block yourself");
    }

    const target = await prisma.user.findUnique({
      where: { userId: blockedUserId },
      select: { userId: true, deletedAt: true },
    });
    if (!target || target.deletedAt) {
      throw new AppError(404, "USER_NOT_FOUND", "User does not exist");
    }

    const block = await prisma.userBlock.upsert({
      where: {
        blockingUserId_blockedUserId: {
          blockingUserId: auth.user.userId,
          blockedUserId,
        },
      },
      update: {},
      create: {
        blockingUserId: auth.user.userId,
        blockedUserId,
      },
    });

    response.status(200).json({
      block: {
        blockedUserId: String(block.blockedUserId),
        blockedAt: block.blockedAt,
      },
    });
  },
);

blocksRouter.delete(
  "/:userId",
  requireAuth,
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const blockedUserId = positiveId(request.params.userId, "userId");

    await prisma.userBlock.deleteMany({
      where: {
        blockingUserId: auth.user.userId,
        blockedUserId,
      },
    });

    response.status(204).send();
  },
);
