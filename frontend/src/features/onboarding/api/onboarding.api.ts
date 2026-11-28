import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";
import type { OrganizationProfileData } from "../types/onboarding.types";

export const saveMyInterests = async (interestIds: number[]): Promise<void> => {
  await api.put(ENDPOINTS.PROFILE.INTERESTS, { interestIds });
};

export const createOrganizationProfile = async (
  data: OrganizationProfileData
): Promise<void> => {
  await api.post(ENDPOINTS.ORGANIZATION.ME, data);
};
