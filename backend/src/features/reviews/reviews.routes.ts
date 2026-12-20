import { Router } from "express";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireRole, requireVerifiedEmail } from "../auth/middleware";
import { outingIdFrom } from "../outings/outings.validation";
import {
  createReview, deleteOwnReview, listReviews, listReviewNotifications, reviewIdFrom, reviewInputFrom,
  updateOwnReview,
} from "./reviews.service";

export const reviewsRouter = Router();
reviewsRouter.use(requireAuth, requireRole("student"), requireVerifiedEmail);

reviewsRouter.get("/reviews/notifications", async (request, response) => {
  response.setHeader("Cache-Control", "no-store");
  response.json({ notifications: await listReviewNotifications(request.auth as AuthContext) });
});

reviewsRouter.get("/:outingId/reviews", async (request, response) => {
  const reviews = await listReviews(request.auth as AuthContext, outingIdFrom(request.params.outingId));
  response.json(reviews);
});

reviewsRouter.post("/:outingId/reviews", async (request, response) => {
  const review = await createReview(
    request.auth as AuthContext,
    outingIdFrom(request.params.outingId),
    reviewInputFrom(request.body),
  );
  response.status(201).json(review);
});

reviewsRouter.patch("/:outingId/reviews/:reviewId", async (request, response) => {
  const review = await updateOwnReview(
    request.auth as AuthContext,
    outingIdFrom(request.params.outingId),
    reviewIdFrom(request.params.reviewId),
    reviewInputFrom(request.body),
  );
  response.json(review);
});

reviewsRouter.delete("/:outingId/reviews/:reviewId", async (request, response) => {
  await deleteOwnReview(
    request.auth as AuthContext,
    outingIdFrom(request.params.outingId),
    reviewIdFrom(request.params.reviewId),
  );
  response.status(204).send();
});
