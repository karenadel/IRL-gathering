import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";
import type {
  CreateCustomInterestPayload,
  Interest,
} from "../types/interests.types";

interface InterestResponse {
  id: string;
  name: string;
  icon?: string | null;
  category: string | null;
  isCustom: boolean;
  isActive?: boolean;
  canDelete?: boolean;
}

interface InterestCatalogResponse {
  interests: InterestResponse[];
}

interface SelectedInterestsResponse {
  interestIds: string[];
}

interface SaveInterestsResponse {
  interestIds: string[];
  onboardingComplete: boolean;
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
    isActive: interest.isActive ?? true,
    canDelete: Boolean(interest.canDelete),
  }));
};

export const getMyInterestIds = async (): Promise<number[]> => {
  const response = await api.get<SelectedInterestsResponse>(
    ENDPOINTS.PROFILE.INTERESTS,
  );
  return response.data.interestIds.map(numericId);
};

export const saveMyInterests = async (
  interestIds: number[],
): Promise<{ interestIds: number[]; onboardingComplete: boolean }> => {
  const response = await api.put<SaveInterestsResponse>(
    ENDPOINTS.PROFILE.INTERESTS,
    { interestIds },
  );
  return {
    interestIds: response.data.interestIds.map(numericId),
    onboardingComplete: response.data.onboardingComplete,
  };
};

export const createCustomInterest = async (
  payload: CreateCustomInterestPayload,
): Promise<Interest> => {
  const body: { name: string; category?: string } = {
    name: payload.name.trim(),
  };
  const trimmedCategory = payload.category?.trim();
  if (trimmedCategory) {
    body.category = trimmedCategory;
  }

  const response = await api.post<InterestResponse>(
    ENDPOINTS.INTERESTS.CUSTOM,
    body,
  );

  return {
    id: numericId(response.data.id),
    name: response.data.name,
    category: response.data.category,
    isCustom: response.data.isCustom,
    isActive: response.data.isActive ?? true,
    canDelete: Boolean(response.data.canDelete),
  };
};

export const deleteCustomInterest = async (interestId: number): Promise<void> => {
  await api.delete(`${ENDPOINTS.INTERESTS.CUSTOM}/${encodeURIComponent(String(interestId))}`);
};
