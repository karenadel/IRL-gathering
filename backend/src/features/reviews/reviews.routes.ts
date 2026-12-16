import { Router } from "express";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireRole, requireVerifiedEmail } from "../auth/middleware";
import { outingIdFrom } from "../outings/outings.validation";
import { createReview, listReviews, reviewInputFrom } from "./reviews.service";

export const reviewsRouter = Router();
reviewsRouter.use(requireAuth, requireRole("student"), requireVerifiedEmail);

reviewsRouter.get("/:outingId/reviews", async (request, response) => {
  const reviews = await listReviews(request.auth as AuthContext, outingIdFrom(request.params.outingId));
  response.json({ reviews });
});

reviewsRouter.post("/:outingId/reviews", async (request, response) => {
  const review = await createReview(
    request.auth as AuthContext,
    outingIdFrom(request.params.outingId),
    reviewInputFrom(request.body),
  );
  response.status(201).json(review);
});
