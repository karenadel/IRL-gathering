import { v2 as cloudinary } from "cloudinary";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors";

function setupStorage() {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new AppError(503, "PHOTO_STORAGE_UNAVAILABLE", "Profile photo storage is not configured");
  }
  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
}

const publicIdFor = (userId: number) => `irlg/user-photos/user-${userId}`;

export async function uploadProfilePhoto(userId: number, buffer: Buffer): Promise<string> {
  setupStorage();
  try {
    const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream({
        public_id: publicIdFor(userId), overwrite: true, invalidate: true,
        resource_type: "image",
      }, (error, response) => {
        if (error || !response?.secure_url) reject(error ?? new Error("Missing secure image URL"));
        else resolve({ secure_url: response.secure_url });
      });
      stream.end(buffer);
    });
    return result.secure_url;
  } catch (error) {
    console.error("Profile photo upload failed", error);
    throw new AppError(503, "PHOTO_UPLOAD_FAILED", "Profile photo could not be uploaded");
  }
}

export async function removeProfilePhoto(userId: number): Promise<void> {
  setupStorage();
  try {
    const result = await cloudinary.uploader.destroy(publicIdFor(userId), {
      resource_type: "image", invalidate: true,
    });
    if (result.result !== "ok" && result.result !== "not found") {
      throw new Error("Cloudinary did not confirm deletion");
    }
  } catch (error) {
    console.error("Profile photo deletion failed", error);
    throw new AppError(503, "PHOTO_DELETE_FAILED", "Profile photo could not be removed");
  }
}
