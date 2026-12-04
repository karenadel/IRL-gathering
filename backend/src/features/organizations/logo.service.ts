import { v2 as cloudinary } from "cloudinary";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors";

function configureCloudinary(): void {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new AppError(
      503,
      "LOGO_STORAGE_UNAVAILABLE",
      "Organization logo storage is not configured",
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
}

function publicIdFor(organizationId: number): string {
  return `irlg/organization-logos/organization-${organizationId}`;
}

export async function uploadOrganizationLogo(
  organizationId: number,
  buffer: Buffer,
): Promise<string> {
  configureCloudinary();

  try {
    const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          public_id: publicIdFor(organizationId),
          overwrite: true,
          resource_type: "image",
        },
        (error, uploadResult) => {
          if (error || !uploadResult?.secure_url) {
            reject(error ?? new Error("Cloudinary returned no secure URL"));
            return;
          }
          resolve({ secure_url: uploadResult.secure_url });
        },
      );

      stream.end(buffer);
    });

    return result.secure_url;
  } catch (error) {
    console.error("Organization logo upload failed", error);
    throw new AppError(
      503,
      "LOGO_UPLOAD_FAILED",
      "The organization logo could not be uploaded",
    );
  }
}

export async function deleteOrganizationLogo(
  organizationId: number,
): Promise<void> {
  configureCloudinary();

  try {
    await cloudinary.uploader.destroy(publicIdFor(organizationId), {
      resource_type: "image",
      invalidate: true,
    });
  } catch (error) {
    console.error("Organization logo deletion failed", error);
    throw new AppError(
      503,
      "LOGO_DELETE_FAILED",
      "The organization logo could not be removed",
    );
  }
}
