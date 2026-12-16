import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";
import type { Interest } from "../types/interests.types";

interface InterestResponse {
  id: string;
  name: string;
  category: string | null;
  isCustom: boolean;
  isActive: boolean;
  canDelete: boolean;
}

interface InterestCatalogResponse {
  interests: InterestResponse[];
}

interface SelectedInterestsResponse {
  interestIds: string[];
}

function numericId(id: string): number {
  const parsed = Number(id);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new Error("The interests API returned an invalid ID");
  }
  return parsed;
}

export const getInterests = async (): Promise<Interest[]> => {
  const response = await api.get<InterestCatalogResponse>(ENDPOINTS.INTERESTS.LIST);

  return response.data.interests.map((interest) => ({
    ...interest,
    id: numericId(interest.id),
  }));
};

export const getMyInterestIds = async (): Promise<number[]> => {
  const response = await api.get<SelectedInterestsResponse>(
    ENDPOINTS.PROFILE.INTERESTS,
  );
  return response.data.interestIds.map(numericId);
};
