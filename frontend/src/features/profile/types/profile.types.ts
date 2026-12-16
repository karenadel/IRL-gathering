import type {
  AccountState,
  Gender,
  ModeratorApprovalStatus,
  UserRole,
} from "../../auth/types/auth.types";
import type { Interest } from "../../interests/types/interests.types";
import type { Organization } from "../../organizer/types/organization.types";

export interface OwnProfile {
  id: string;
  fullName: string;
  profilePhotoUrl: string | null;
  email: string;
  role: UserRole;
  gender: Gender;
  contact: string;
  academicYear: number | null;
}

export type OwnProfileUpdate = Pick<
  OwnProfile,
  "fullName" | "gender" | "contact"
> & {
  academicYear?: number;
};

/** Read-only account state that comes from `/auth/me`, not `/profile/me`. */
export interface ProfileAccountSummary {
  accountState: AccountState;
  emailVerified: boolean;
  onboardingComplete: boolean;
  moderatorApprovalStatus: ModeratorApprovalStatus | null;
}

/** Extra backend-supported data rendered by the role-specific card. */
export interface ProfileExtras {
  interests: Interest[];
  organization: Organization | null;
}

export interface ProfileSaveResult {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
}
