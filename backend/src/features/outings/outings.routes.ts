import { Router } from "express";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import {
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from "../auth/middleware";
import {
  academicYearFrom,
  requiredString,
  optionalString,
} from "../auth/validation";
import multer from "multer";
import { uploadOutingImage } from "./outing-image.service";
export const outingsRouter = Router();
/**
 * Outing creation flow:
 * 1. The student enters the title and description.
 * 2. The student selects one interest.
 * 3. The student selects an existing venue or creates a new one.
 * 4. The student enters the outing date, start time, and end time.
 * 5. The student enters the optional budget and total capacity.
 * 6. The student selects the audience and academic-year restrictions.
 * 7. Validate all entered data and publish the outing.
 */

const outingImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (_request, file, callback) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.mimetype)) {
      callback(
        new AppError(
          400,
          "INVALID_IMAGE_TYPE",
          "Image must be JPEG, PNG or WebP",
        ),
      );
      return;
    }

    callback(null, true);
  },
});
outingsRouter.post(
  "/image",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  outingImageUpload.single("image"),
  async (request, response) => {
    if (!request.file) {
      throw new AppError(400, "IMAGE_REQUIRED", "Select an image to upload");
    }

    try {
      const imageUrl = await uploadOutingImage(request.file.buffer);

      response.status(201).json({ imageUrl });
    } catch {
      throw new AppError(
        502,
        "IMAGE_UPLOAD_FAILED",
        "The image could not be uploaded",
      );
    }
  },
);
outingsRouter.post(
  "/",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const body = request.body as Record<string, unknown> | undefined;
    // title and description are required !
    const title = requiredString(body?.title, "title", 200);
    const description = requiredString(body?.description, "description", 5000);
    const imageUrl = optionalString(body?.imageUrl, "imageUrl", 2048);

    if (imageUrl) {
      try {
        const url = new URL(imageUrl);

        if (url.protocol !== "http:" && url.protocol !== "https:") {
          throw new Error();
        }
      } catch {
        throw new AppError(
          400,
          "INVALID_IMAGE_URL",
          "imageUrl must be a valid HTTP or HTTPS URL",
        );
      }
    }

    const interestId = Number(body?.interestId);
    const venueId = Number(body?.venueId);

    if (!Number.isInteger(interestId) || interestId <= 0) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "interestId must be a positive integer",
      );
    }

    if (!Number.isInteger(venueId) || venueId <= 0) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "venueId must be a positive integer",
      );
    }

    const interest = await prisma.interest.findUnique({
      where: { interestId },
      select: { interestId: true },
    });

    if (!interest) {
      throw new AppError(
        400,
        "UNKNOWN_INTEREST",
        "The selected interest does not exist",
      );
    }

    const venue = await prisma.venue.findUnique({
      where: { venueId },
      select: { venueId: true },
    });

    if (!venue) {
      throw new AppError(
        400,
        "UNKNOWN_VENUE",
        "The selected venue does not exist",
      );
    }

    const startAt = new Date(requiredString(body?.startAt, "startAt", 50));

    const endAt = new Date(requiredString(body?.endAt, "endAt", 50));

    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Start and end times must be valid",
      );
    }

    if (startAt <= new Date()) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "The outing must start in the future",
      );
    }

    if (endAt <= startAt) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "End time must be after start time",
      );
    }

    const capacity = Number(body?.capacity);

    if (!Number.isInteger(capacity) || capacity <= 0) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "capacity must be a positive integer",
      );
    }

    const budgetPerPerson =
      body?.budgetPerPerson === undefined ||
      body?.budgetPerPerson === null ||
      body?.budgetPerPerson === ""
        ? null
        : Number(body.budgetPerPerson);

    if (
      budgetPerPerson !== null &&
      (!Number.isFinite(budgetPerPerson) || budgetPerPerson < 0)
    ) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "budgetPerPerson must be zero or a positive number",
      );
    }

    const audienceGender = body?.audienceGender ?? "all";

    if (
      typeof audienceGender !== "string" ||
      !["all", "female", "male"].includes(audienceGender)
    ) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "audienceGender must be all, female or male",
      );
    }

    const minAcademicYear =
      body?.minAcademicYear === undefined ||
      body?.minAcademicYear === null ||
      body?.minAcademicYear === ""
        ? null
        : academicYearFrom(body.minAcademicYear);

    const maxAcademicYear =
      body?.maxAcademicYear === undefined ||
      body?.maxAcademicYear === null ||
      body?.maxAcademicYear === ""
        ? null
        : academicYearFrom(body.maxAcademicYear);

    if ((minAcademicYear === null) !== (maxAcademicYear === null)) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Both minimum and maximum academic years are required",
      );
    }

    if (
      minAcademicYear !== null &&
      maxAcademicYear !== null &&
      minAcademicYear > maxAcademicYear
    ) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Minimum academic year cannot exceed maximum academic year",
      );
    }

    const outing = await prisma.outing.create({
      data: {
        hostStudentId: auth.user.userId,
        venueId,
        interestId,
        title,
        description,
        imageUrl,
        startAt,
        endAt,
        budgetPerPerson,
        capacity,
        audienceGender,
        minAcademicYear,
        maxAcademicYear,
      },
      select: {
        outingId: true,
        status: true,
      },
    });

    response.status(201).json({
      id: String(outing.outingId),
      status: outing.status,
    });
  },
);
