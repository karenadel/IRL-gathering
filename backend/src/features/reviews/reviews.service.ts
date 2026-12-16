import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import { getOutingDetails } from "../outings/outings.service";

export function reviewInputFrom(value: unknown): { rating: number; comment: string | null } {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new AppError(400, "VALIDATION_ERROR", "A review body is required");
  }
  const body = value as Record<string, unknown>;
  if (Object.keys(body).some((key) => !["rating", "comment"].includes(key)) ||
    !Number.isInteger(body.rating) || (body.rating as number) < 1 || (body.rating as number) > 5 ||
    (body.comment !== undefined && body.comment !== null && typeof body.comment !== "string")) {
    throw new AppError(400, "VALIDATION_ERROR", "Provide rating 1–5 and an optional comment");
  }
  const comment = typeof body.comment === "string" ? body.comment.trim() : null;
  if (comment && comment.length > 2000) {
    throw new AppError(400, "VALIDATION_ERROR", "Comment cannot exceed 2000 characters");
  }
  return { rating: body.rating as number, comment: comment || null };
}

async function visibleOuting(auth: AuthContext, outingId: number) {
  // Reuse the student detail rule: blocks, audience and deleted hosts must not leak via reviews.
  await getOutingDetails(auth, outingId);
  const outing = await prisma.outing.findUnique({
    where: { outingId },
    select: { hostStudentId: true, status: true },
  });
  if (!outing) throw new AppError(404, "OUTING_NOT_FOUND", "Outing does not exist");
  return outing;
}

export async function listReviews(auth: AuthContext, outingId: number) {
  await visibleOuting(auth, outingId);
  const reviews = await prisma.review.findMany({
    where: { outingId },
    orderBy: [{ createdAt: "desc" }, { reviewId: "desc" }],
    select: {
      reviewId: true, studentId: true, rating: true, comment: true, createdAt: true,
      student: { select: { user: { select: { fullName: true, deletedAt: true } } } },
    },
  });
  return reviews.map(({ student, studentId, reviewId, ...review }) => ({
    id: String(reviewId),
    author: student.user.deletedAt
      ? { id: null, fullName: "Deleted account" }
      : { id: String(studentId), fullName: student.user.fullName },
    ...review,
  }));
}

export async function createReview(
  auth: AuthContext,
  outingId: number,
  input: { rating: number; comment: string | null },
) {
  const outing = await visibleOuting(auth, outingId);
  if (outing.status !== "completed") {
    throw new AppError(409, "OUTING_STATE_CONFLICT", "Only completed outings can be reviewed");
  }
  const studentId = auth.user.userId;
  if (outing.hostStudentId !== studentId) {
    const attendance = await prisma.participation.findUnique({
      where: { studentId_outingId: { studentId, outingId } },
      select: { joinStatus: true, attendanceStatus: true },
    });
    if (attendance?.joinStatus !== "accepted" || attendance.attendanceStatus !== "attended") {
      throw new AppError(403, "REVIEW_NOT_ELIGIBLE", "Only the host or an attended participant can review");
    }
  }
  try {
    const review = await prisma.review.create({
      data: { studentId, outingId, ...input },
      select: { reviewId: true, rating: true, comment: true, createdAt: true },
    });
    return { id: String(review.reviewId), author: { id: String(studentId), fullName: auth.user.fullName }, rating: review.rating, comment: review.comment, createdAt: review.createdAt };
  } catch (error) {
    // Database uniqueness, not a pre-check, resolves simultaneous submissions.
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      throw new AppError(409, "REVIEW_ALREADY_EXISTS", "You already reviewed this outing");
    }
    throw error;
  }
}
