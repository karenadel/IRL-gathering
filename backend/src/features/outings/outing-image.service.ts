import {
  cloudinary,
  configureCloudinary,
  isCloudinaryConfigured,
} from "../../config/cloudinary";
import { AppError } from "../../shared/errors";

export function uploadOutingImage(buffer: Buffer): Promise<string> {
  if (!isCloudinaryConfigured()) {
    return Promise.reject(
      new AppError(
        503,
        "IMAGE_STORAGE_UNAVAILABLE",
        "Image upload storage is not configured",
      ),
    );
  }

  configureCloudinary();

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: "irl-gathering/outings",
        resource_type: "image",
      },
      (error, result) => {
        if (error || !result?.secure_url) {
          reject(error ?? new Error("Cloudinary upload failed"));
          return;
        }

        resolve(result.secure_url);
      },
    );

    uploadStream.end(buffer);
  });
}
