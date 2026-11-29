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

/**
 * Discovery flow:
 * 1. Show open upcoming outings.
 * 2. Apply gender and academic-year restrictions.
 * 3. Hide outings when either student blocked the other.
 * 4. Hide the exact venue address and location link.
 * 5. Return capacity and available places.
 */
outingsRouter.get(
  "/",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const student = auth.user.student;

    if (!student) {
      throw new AppError(
        403,
        "STUDENT_PROFILE_REQUIRED",
        "Student profile is required",
      );
    }
    // can see only upcoming outings not the past ones
    const outings = await prisma.outing.findMany({
      where: {
        status: "open",
        startAt: {
          gt: new Date(),
        },
        // check if there any block between the host and the student
        host: {
          user: {
            blocksMade: {
              none: {
                blockedUserId: auth.user.userId,
              },
            },
            blocksReceived: {
              none: {
                blockingUserId: auth.user.userId,
              },
            },
          },
        },
        AND: [
          {
            //GENDER RESTRICTION (what will appear to the student)
            // all-> all students
            // female-> only female students
            // male-> only male students
            OR: [
              { audienceGender: "all" },
              { audienceGender: auth.user.gender },
            ],
          },
          {
            //ACADEMIC YEAR RESTRICTION
            // must be in the range of the outings
            OR: [
              { minAcademicYear: null },
              {
                minAcademicYear: {
                  lte: student.academicYear,
                },
              },
            ],
          },
          {
            OR: [
              { maxAcademicYear: null },
              {
                maxAcademicYear: {
                  gte: student.academicYear,
                },
              },
            ],
          },
        ],
      }, // show them by closest starting date and limit to 50 outings
      orderBy: {
        startAt: "asc",
      },
      take: 50,
      select: {
        outingId: true,
        title: true,
        description: true,
        imageUrl: true,
        startAt: true,
        endAt: true,
        budgetPerPerson: true,
        capacity: true,
        audienceGender: true,
        minAcademicYear: true,
        maxAcademicYear: true,
        host: {
          select: {
            user: {
              select: {
                userId: true,
                fullName: true,
              },
            },
          },
        },
        interest: {
          select: {
            interestId: true,
            interestName: true,
            interestCategory: true,
          },
        }, // the detialed information (address and location link) will be shown only after the approval

        venue: {
          select: {
            venueId: true,
            venueName: true,
            generalArea: true,
          },
        }, //check the capacity
        _count: {
          select: {
            participations: {
              where: {
                joinStatus: "approved",
              },
            },
          },
        },
      },
    });

    response.status(200).json({
      outings: outings.map((outing) => ({
        id: String(outing.outingId),
        title: outing.title,
        description: outing.description,
        imageUrl: outing.imageUrl,
        startAt: outing.startAt,
        endAt: outing.endAt,
        budgetPerPerson: outing.budgetPerPerson?.toString() ?? null,
        capacity: outing.capacity,
        approvedParticipants: outing._count.participations,
        availablePlaces: outing.capacity - outing._count.participations,
        audienceGender: outing.audienceGender,
        minAcademicYear: outing.minAcademicYear,
        maxAcademicYear: outing.maxAcademicYear,
        host: {
          id: String(outing.host.user.userId),
          name: outing.host.user.fullName,
        },
        interest: {
          id: String(outing.interest.interestId),
          name: outing.interest.interestName,
          category: outing.interest.interestCategory,
        },
        venue: {
          id: String(outing.venue.venueId),
          name: outing.venue.venueName,
          generalArea: outing.venue.generalArea,
        },
      })),
    });
  },
);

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
