export type UserRole =
  | "student"
  | "organizer"
  | "moderator"
  | "administrator";

export type AccountState =
  | "active"
  | "pending_approval" // TODO(backend): moderators waiting for an admin
  | "suspended"
  | "banned"
  | "deactivated";

export type StudentIdStatus =
  | "not_submitted"
  | "pending"
  | "approved"
  | "rejected";

export interface CurrentUser {
  id: string;
  fullName: string | null;
  email: string;
  role: UserRole;
  accountState: AccountState;
  emailVerified: boolean;
  studentIdStatus: StudentIdStatus | null;
  academicYear: number | null;
  // TODO(backend): true once the first-time setup is done (student picked
  // interests / organizer created the organization). Optional on purpose:
  // while it's missing nobody gets stuck on an onboarding screen.
  onboardingCompleted?: boolean;
}

export interface IdentityResponse {
  user: CurrentUser;
}

export interface LoginCredentials {
  email: string;
  password: string;
}


export interface StudentSignupData {
  fullName: string;
  email: string;
  password: string;
  academicYear: number;
  gender: "male" | "female";
  contact: string; // "+20" followed by 10 digits
  interestIds?: number[]; // now chosen on the onboarding screen after the email code
}


export interface OrganizerSignupData {
  organizationName: string;
  email: string;
  password: string;
  description: string;
}

export interface EmailVerificationData {
  code: string;
}



// The three account types a person can pick on the signup page.
// (UserRole also contains "administrator", but admins are never self-registered.)
export type SignupAccountType = "student" | "organizer" | "moderator";