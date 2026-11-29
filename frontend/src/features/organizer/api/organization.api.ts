import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";

import type {
  Organization,
  GetMyOrganizationResponse,
  UpdateOrganizationPayload,
  UpdateOrganizationResponse,
} from "../types/organization.types";

export const getMyOrganization = async (): Promise<Organization> => {
  const response = await api.get<GetMyOrganizationResponse>(
    ENDPOINTS.ORGANIZATION.ME
  );

  return response.data.organization;
};

export const updateMyOrganization = async (
  data: UpdateOrganizationPayload
): Promise<Organization> => {
  const response = await api.patch<UpdateOrganizationResponse>(
    ENDPOINTS.ORGANIZATION.ME,
    data
  );

  return response.data.organization;
};