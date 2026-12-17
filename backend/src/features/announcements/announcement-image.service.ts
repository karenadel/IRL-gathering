import {
  cloudinary,
  configureCloudinary,
  isCloudinaryConfigured,
} from "../../config/cloudinary";
import { AppError } from "../../shared/errors";

export function validAnnouncementImage(file: Express.Multer.File): boolean {
  const b = file.buffer;
  if (file.mimetype === "image/jpeg") {
    return b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  }
  if (file.mimetype === "image/png") {
    return b.length >= 8 &&
      b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (file.mimetype === "image/webp") {
    return b.length >= 12 &&
      b.toString("ascii", 0, 4) === "RIFF" &&
      b.toString("ascii", 8, 12) === "WEBP";
  }
  return false;
}

export function uploadAnnouncementImage(buffer: Buffer): Promise<string> {
  if (!isCloudinaryConfigured()) {
    return Promise.reject(new AppError(503, "IMAGE_STORAGE_UNAVAILABLE", "Image upload storage is not configured"));
  }
  configureCloudinary();
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "irl-gathering/announcements", resource_type: "image" },
      (error, result) => {
        if (error || !result?.secure_url) {
          reject(new AppError(502, "IMAGE_UPLOAD_FAILED", "Image upload failed; please retry"));
          return;
        }
        resolve(result.secure_url);
      },
    );
    stream.end(buffer);
  });
}
