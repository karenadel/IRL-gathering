import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";

import type {
  LogoUploadResponse,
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

/** Uploads a new logo (multipart field `logo`) and returns the stored URL. */
export const uploadOrganizationLogo = async (file: File): Promise<string> => {
  const formData = new FormData();
  formData.append("logo", file);

  const response = await api.put<LogoUploadResponse>(
    ENDPOINTS.ORGANIZATION.LOGO,
    formData
  );

  return response.data.logoUrl;
};

export const deleteOrganizationLogo = async (): Promise<void> => {
  await api.delete(ENDPOINTS.ORGANIZATION.LOGO);
};