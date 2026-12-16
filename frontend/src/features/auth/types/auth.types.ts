export type UserRole =
  | "student"
  | "organizer"
  | "moderator"
  | "administrator";

export type AccountState =
  | "active"
  | "suspended"
  | "banned"
  | "deactivated";

export type Gender = "male" | "female";
export type ModeratorApprovalStatus = "pending" | "approved" | "rejected";

export interface CurrentUser {
  id: string;
  fullName: string;
  profilePhotoUrl: string | null;
  email: string;
  role: UserRole;
  accountState: AccountState;
  emailVerified: boolean;
  academicYear: number | null;
  onboardingComplete: boolean;
  moderatorApprovalStatus: ModeratorApprovalStatus | null;
  isAbsolute: boolean;
}

export interface IdentityResponse {
  user: CurrentUser;
}

export interface EmailVerificationResult {
  status: "sent" | "failed";
  retryAfterSeconds: number;
}

export interface RegistrationResponse extends IdentityResponse {
  emailVerification: EmailVerificationResult;
}

export interface EmailVerificationSendResponse {
  emailVerification: EmailVerificationResult;
}

export interface PasswordResetRequestResponse {
  message: string;
}

export interface PasswordResetVerifyResponse {
  resetToken: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}


export interface AccountSignupData {
  fullName: string;
  email: string;
  password: string;
  gender: Gender;
  contact: string;
}

export interface StudentSignupData extends AccountSignupData {
  academicYear: number;
}

export interface EmailVerificationData {
  code: string;
}

// The three account types a person can pick on the signup page.
// (UserRole also contains "administrator", but admins are never self-registered.)
export type SignupAccountType = "student" | "organizer" | "moderator";
export interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
}
