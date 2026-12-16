import { Router } from "express";
import multer from "multer";
import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import { requireAuth, requireRole, requireVerifiedEmail } from "../auth/middleware";
import {
  academicYearFrom,
  contactFrom,
  fullNameFrom,
  genderFrom,
  interestIdsFrom,
} from "../auth/validation";
import {
  getPublicStudentProfile,
  toProfile,
  updateOwnProfile,
  type ProfileUpdate,
} from "./profile.service";
import { removeProfilePhoto, uploadProfilePhoto } from "./profile-photo.service";

export const profileRouter = Router();

const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      callback(new AppError(400, "INVALID_PROFILE_PHOTO", "Choose a JPEG, PNG or WebP photo"));
      return;
    }
    callback(null, true);
  },
});

function hasImageSignature(file: Express.Multer.File): boolean {
  const b = file.buffer;
  return (file.mimetype === "image/jpeg" && b.length >= 3 &&
      b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)
    || (file.mimetype === "image/png" && b.length >= 8 &&
      b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
    || (file.mimetype === "image/webp" && b.length >= 12 &&
      b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP");
}

profileRouter.put("/me/photo", requireAuth, requireVerifiedEmail,
  photoUpload.single("photo"), async (request, response) => {
    if (!request.file || !hasImageSignature(request.file)) {
      throw new AppError(400, "INVALID_PROFILE_PHOTO", "Choose a valid JPEG, PNG or WebP photo");
    }
    const userId = (request.auth as AuthContext).user.userId;
    const profilePhotoUrl = await uploadProfilePhoto(userId, request.file.buffer);
    await prisma.user.update({ where: { userId }, data: { profilePhotoUrl } });
    response.json({ profilePhotoUrl });
  });

profileRouter.delete("/me/photo", requireAuth, requireVerifiedEmail,
  async (request, response) => {
    const userId = (request.auth as AuthContext).user.userId;
    const current = await prisma.user.findUniqueOrThrow({
      where: { userId }, select: { profilePhotoUrl: true },
    });
    if (current.profilePhotoUrl) {
      await removeProfilePhoto(userId);
      await prisma.user.update({ where: { userId }, data: { profilePhotoUrl: null } });
    }
    response.status(204).send();
  });

profileRouter.get("/me", requireAuth, (request, response) => {
  const auth = request.auth as AuthContext;
  response.status(200).json({ profile: toProfile(auth.user) });
});

profileRouter.patch("/me", requireAuth, async (request, response) => {
  const auth = request.auth as AuthContext;
  const data = (request.body as Record<string, unknown> | undefined) ?? {};
  const allowedFields = new Set(["fullName", "gender", "contact", "academicYear"]);

  if (Object.keys(data).some((field) => !allowedFields.has(field))) {
    throw new AppError(400, "VALIDATION_ERROR", "Only profile fields can be edited");
  }
  if (Object.keys(data).length === 0) {
    throw new AppError(400, "VALIDATION_ERROR", "Provide at least one profile field");
  }
  if (data.academicYear !== undefined && auth.user.role !== "student") {
    throw new AppError(400, "VALIDATION_ERROR", "academicYear is only available to students");
  }

  const update: ProfileUpdate = {
    ...(data.fullName !== undefined ? { fullName: fullNameFrom(data.fullName) } : {}),
    ...(data.gender !== undefined ? { gender: genderFrom(data.gender) } : {}),
    ...(data.contact !== undefined ? { contact: contactFrom(data.contact) } : {}),
    ...(data.academicYear !== undefined
      ? { academicYear: academicYearFrom(data.academicYear) }
      : {}),
  };
  const user = await updateOwnProfile(auth.user.userId, update);
  response.status(200).json({ profile: toProfile(user) });
});

// Return the student's currently selected interests
profileRouter.get(
  "/me/interests",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;

    const selectedInterests = await prisma.studentInterest.findMany({
      where: {
        studentId: auth.user.userId,
      },
      orderBy: {
        selectedAt: "asc",
      },
      select: {
        interestId: true,
      },
    });

    response.status(200).json({
      interestIds: selectedInterests.map((selection) =>
        String(selection.interestId),
      ),
    });
  },
);

// Flow:
// 1. student selects interests on onboarding page
// 2. student submits selected interests
// 3. make sure that all the selected interests are in the db
// 4. Interests are saved
// 5. student can update his new interests at anytime by checking and unchecking
// 6. marks onboarding as complete for the user

profileRouter.put(
  "/me/interests",
  requireAuth,
  requireRole("student"), // verify the role (student)
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const interestIds = interestIdsFrom(
      (request.body as Record<string, unknown> | undefined)?.interestIds,
    );
    // Student must atleast select one interest
    if (interestIds.length === 0) {
      throw new AppError(
        400,
        "INTEREST_REQUIRED",
        "Select at least one interest",
      );
    }
    await prisma.$transaction(async (tx) => {
      const [found, existing] = await Promise.all([
        tx.interest.findMany({ where: { interestId: { in: interestIds } },
          select: { interestId: true, isActive: true } }),
        tx.studentInterest.findMany({ where: { studentId: auth.user.userId },
          select: { interestId: true } }),
      ]);
      const previous = new Set(existing.map((row) => row.interestId));
      if (found.length !== interestIds.length) {
        throw new AppError(400, "UNKNOWN_INTEREST", "One or more interests do not exist");
      }
      if (found.some((row) => !row.isActive && !previous.has(row.interestId))) {
        throw new AppError(409, "INTEREST_UNAVAILABLE", "A new interest is unavailable");
      }
      await tx.studentInterest.deleteMany({
        where: { studentId: auth.user.userId, interestId: { notIn: interestIds } },
      });

      const additions = interestIds.filter((interestId) => !previous.has(interestId));
      if (additions.length) await tx.studentInterest.createMany({
        data: additions.map((interestId) => ({
          studentId: auth.user.userId,
          interestId,
        })),
      });

      await tx.student.update({
        where: { userId: auth.user.userId },
        data: { onboardingCompletedAt: new Date() },
      });
    });

    response.status(200).json({
      interestIds: interestIds.map(String),
      onboardingComplete: true,
    });
  },
);

profileRouter.get(
  "/students/:studentId",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const rawId = request.params.studentId;
    if (typeof rawId !== "string" || !/^[1-9][0-9]*$/.test(rawId)) {
      throw new AppError(400, "VALIDATION_ERROR", "studentId must be a positive integer");
    }

    const studentId = Number(rawId);
    if (!Number.isSafeInteger(studentId)) {
      throw new AppError(400, "VALIDATION_ERROR", "studentId must be a positive integer");
    }

    const profile = await getPublicStudentProfile(auth.user.userId, studentId);
    response.status(200).json({ profile });
  },
);
