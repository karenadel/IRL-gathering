import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";
import type { OrganizationProfileData } from "../types/onboarding.types";

// TODO(backend): confirm method, path and body shape.
export const saveMyInterests = async (interestIds: number[]): Promise<void> => {
  await api.put(ENDPOINTS.PROFILE.INTERESTS, { interestIds });
};

// Sent as multipart/form-data because of the logo file.
export const createOrganizationProfile = async (
  data: OrganizationProfileData
): Promise<void> => {
  const body = new FormData();
  body.append("organizationName", data.organizationName);
  body.append("organizationType", data.organizationType);
  body.append("description", data.description);
  body.append("contactPhone", data.contactPhone);
  body.append("contactEmail", data.contactEmail);
  if (data.logo) body.append("logo", data.logo);

  await api.post(ENDPOINTS.ORGANIZATION.ME, body);
};
