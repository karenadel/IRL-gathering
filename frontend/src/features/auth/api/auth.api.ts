import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";

import type {
  IdentityResponse,
  LoginCredentials,
  StudentSignupData,
  OrganizerSignupData,
  EmailVerificationData,
} from "../types/auth.types";

export const loginUser = async (
  credentials: LoginCredentials
): Promise<IdentityResponse> => {
  const response = await api.post<IdentityResponse>(
    ENDPOINTS.AUTH.LOGIN,
    credentials
  );

  return response.data;
};

export const getCurrentUser = async (): Promise<IdentityResponse> => {
  const response = await api.get<IdentityResponse>(
    ENDPOINTS.AUTH.ME
  );

  return response.data;
};

export const logoutUser = async (): Promise<void> => {
  await api.post(ENDPOINTS.AUTH.LOGOUT);
};

export const registerStudent = async (
  data: StudentSignupData
): Promise<IdentityResponse> => {
  const response = await api.post<IdentityResponse>(
    ENDPOINTS.AUTH.REGISTER_STUDENT,
    data
  );

  return response.data;
};

export const registerOrganizer = async (
  data: OrganizerSignupData
): Promise<IdentityResponse> => {
  const response = await api.post<IdentityResponse>(
    ENDPOINTS.AUTH.REGISTER_ORGANIZER,
    data
  );

  return response.data;
};

export const sendEmailVerification = async (): Promise<void> => {
  await api.post(ENDPOINTS.AUTH.SEND_EMAIL_VERIFICATION);
};

export const confirmEmailVerification = async (
  data: EmailVerificationData
): Promise<IdentityResponse> => {
  const response = await api.post<IdentityResponse>(
    ENDPOINTS.AUTH.CONFIRM_EMAIL_VERIFICATION,
    data
  );

  return response.data;
};
