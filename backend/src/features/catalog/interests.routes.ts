import { Router } from "express";
import { prisma } from "../../config/prisma";
import { requireAuth, requireRole, requireVerifiedEmail } from "../auth/middleware";

export const interestsRouter = Router();

// No approval state: every stored interest is selectable (D-004).
interestsRouter.get("/", requireAuth, requireRole("student", "administrator"), requireVerifiedEmail, async (_request, response) => {
  const interests = await prisma.interest.findMany({
    orderBy: { interestName: "asc" },
    select: { interestId: true, interestName: true, interestCategory: true },
  });

  response.status(200).json({
    interests: interests.map((interest) => ({
      id: String(interest.interestId),
      name: interest.interestName,
      category: interest.interestCategory,
    })),
  });
});
