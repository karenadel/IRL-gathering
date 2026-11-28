import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";

import type {
  EmailVerificationData,
  EmailVerificationSendResponse,
  IdentityResponse,
  LoginCredentials,
  PasswordResetRequestResponse,
  PasswordResetVerifyResponse,
  RegistrationResponse,
  StudentSignupData,
  AccountSignupData,
  ChangePasswordData,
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
): Promise<RegistrationResponse> => {
  const response = await api.post<RegistrationResponse>(
    ENDPOINTS.AUTH.REGISTER_STUDENT,
    data
  );

  return response.data;
};

export const registerOrganizer = async (
  data: AccountSignupData
): Promise<RegistrationResponse> => {
  const response = await api.post<RegistrationResponse>(
    ENDPOINTS.AUTH.REGISTER_ORGANIZER,
    data
  );

  return response.data;
};

export const registerModerator = async (
  data: AccountSignupData
): Promise<RegistrationResponse> => {
  const response = await api.post<RegistrationResponse>(
    ENDPOINTS.AUTH.REGISTER_MODERATOR,
    data
  );

  return response.data;
};

export const sendEmailVerification =
  async (): Promise<EmailVerificationSendResponse> => {
    const response = await api.post<EmailVerificationSendResponse>(
      ENDPOINTS.AUTH.SEND_EMAIL_VERIFICATION
    );

    return response.data;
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

export const requestPasswordReset = async (
  email: string
): Promise<PasswordResetRequestResponse> => {
  const response = await api.post<PasswordResetRequestResponse>(
    ENDPOINTS.AUTH.REQUEST_PASSWORD_RESET,
    { email }
  );

  return response.data;
};

export const verifyPasswordReset = async (
  email: string,
  code: string
): Promise<string> => {
  const response = await api.post<PasswordResetVerifyResponse>(
    ENDPOINTS.AUTH.VERIFY_PASSWORD_RESET,
    { email, code }
  );
  return response.data.resetToken;
};

export const confirmPasswordReset = async (
  resetToken: string,
  newPassword: string
): Promise<void> => {
  await api.post(ENDPOINTS.AUTH.CONFIRM_PASSWORD_RESET, {
    resetToken,
    newPassword,
  });
};
export const changePassword = async (
  data: ChangePasswordData
): Promise<void> => {
  await api.post(ENDPOINTS.AUTH.CHANGE_PASSWORD, data);
};