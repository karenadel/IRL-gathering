import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";
import type {
  OwnProfile,
  OwnProfileUpdate,
} from "../types/profile.types";

export async function getOwnProfile(): Promise<OwnProfile> {
  const response = await api.get<{ profile: OwnProfile }>(ENDPOINTS.PROFILE.ME);
  return response.data.profile;
}

export async function updateOwnProfile(
  update: OwnProfileUpdate
): Promise<OwnProfile> {
  const response = await api.patch<{ profile: OwnProfile }>(
    ENDPOINTS.PROFILE.ME,
    update
  );
  return response.data.profile;
}

export async function uploadOwnPhoto(file: File): Promise<string> {
  const body = new FormData();
  body.append("photo", file);
  const response = await api.put<{ profilePhotoUrl: string }>(
    `${ENDPOINTS.PROFILE.ME}/photo`, body
  );
  return response.data.profilePhotoUrl;
}

export async function deleteOwnPhoto(): Promise<void> {
  await api.delete(`${ENDPOINTS.PROFILE.ME}/photo`);
}
