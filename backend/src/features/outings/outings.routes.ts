import { Router } from "express";
import multer from "multer";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import {
  requireAuth,
  requireRole,
  requireVerifiedEmail,
} from "../auth/middleware";
import { uploadOutingImage } from "./outing-image.service";
import { createdOutingsHeatmap } from "./outing-heatmap.service";
import {
  cancelOuting,
  completeOuting,
  createOuting,
  discoverOutings,
  getHostedOutings,
  getOutingDetails,
  listPublicOutings,
  recommendOutings,
  updateOuting,
} from "./outings.service";
import {
  createOutingInputFrom,
  discoveryQueryFrom,
  hostingQueryFrom,
  outingIdFrom,
  recommendationQueryFrom,
  updateOutingInputFrom,
} from "./outings.validation";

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
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      console.error("Outing image upload failed", error);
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
outingsRouter.get("/public", async (_request, response) => {
  const result = await listPublicOutings();

  response.status(200).json(result);
});

outingsRouter.get("/public/heatmap", async (_request, response) => {
  response.status(200).json(await createdOutingsHeatmap());
});

outingsRouter.get(
  "/",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const query = discoveryQueryFrom(request.query);
    const result = await discoverOutings(auth, query);

    response.status(200).json(result);
  },
);

outingsRouter.get(
  "/mine",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const query = hostingQueryFrom(request.query);
    const result = await getHostedOutings(auth.user.userId, query);

    response.status(200).json(result);
  },
);

outingsRouter.get(
  "/recommended",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const query = recommendationQueryFrom(request.query);
    const result = await recommendOutings(auth, query);

    response.status(200).json(result);
  },
);

outingsRouter.get(
  "/:outingId",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const outingId = outingIdFrom(request.params.outingId);
    const outing = await getOutingDetails(auth, outingId);

    response.status(200).json(outing);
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
    const input = createOutingInputFrom(request.body);
    const outing = await createOuting(auth.user.userId, input);

    response.status(201).json(outing);
  },
);

outingsRouter.patch(
  "/:outingId/cancel",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const outingId = outingIdFrom(request.params.outingId);
    const outing = await cancelOuting(outingId, auth.user.userId);

    response.status(200).json(outing);
  },
);

outingsRouter.patch(
  "/:outingId/complete",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const outingId = outingIdFrom(request.params.outingId);
    const outing = await completeOuting(outingId, auth.user.userId);

    response.status(200).json(outing);
  },
);

outingsRouter.patch(
  "/:outingId",
  requireAuth,
  requireRole("student"),
  requireVerifiedEmail,
  async (request, response) => {
    const auth = request.auth as AuthContext;
    const outingId = outingIdFrom(request.params.outingId);
    const input = updateOutingInputFrom(request.body);
    const outing = await updateOuting(outingId, auth.user.userId, input);

    response.status(200).json(outing);
  },
);
