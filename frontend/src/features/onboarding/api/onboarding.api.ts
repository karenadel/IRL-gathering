import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";
import type { OrganizationProfileData } from "../types/onboarding.types";

export const saveMyInterests = async (interestIds: number[]): Promise<void> => {
  await api.put(ENDPOINTS.PROFILE.INTERESTS, { interestIds });
};

export const createOrganizationProfile = async (
  data: OrganizationProfileData
): Promise<void> => {
  // TODO(F10 backend): upload `data.logo` and send the stored URL as `logoUrl`.
  // The profile endpoint accepts JSON only, so until logo storage exists the
  // picker stays a local preview and the file is not submitted.
  await api.post(ENDPOINTS.ORGANIZATION.ME, {
    organizationName: data.organizationName,
    organizationType: data.organizationType,
    description: data.description,
    contactPhone: data.contactPhone,
    contactEmail: data.contactEmail,
  });
};
