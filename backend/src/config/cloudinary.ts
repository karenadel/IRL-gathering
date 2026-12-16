import { v2 as cloudinary } from "cloudinary";
import { env } from "./env";

export function isCloudinaryConfigured(): boolean {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  return Boolean(cloudName && apiKey && apiSecret);
}

export function configureCloudinary(): void {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
}

if (isCloudinaryConfigured()) {
  configureCloudinary();
}

export { cloudinary };
