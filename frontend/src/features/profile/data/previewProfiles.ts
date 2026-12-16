import type { UserRole } from "../../auth/types/auth.types";
import type { Interest } from "../../interests/types/interests.types";
import type { Organization } from "../../organizer/types/organization.types";
import type {
  OwnProfile,
  ProfileAccountSummary,
} from "../types/profile.types";

export interface PreviewProfileRecord {
  profile: OwnProfile;
  account: ProfileAccountSummary;
  interests: Interest[];
  organization: Organization | null;
}

const INTEREST = (
  id: number,
  name: string,
  category: string
): Interest => ({
  id,
  name,
  category,
  isCustom: false,
  isActive: true,
  canDelete: false,
});

export const PREVIEW_PROFILE_RECORDS: Record<UserRole, PreviewProfileRecord> = {
  student: {
    profile: {
      id: "preview-student",
      profilePhotoUrl: null,
      fullName: "Mona Ahmed",
      email: "mona.preview@irlg.dev",
      role: "student",
      gender: "female",
      contact: "+201012345678",
      academicYear: 2,
    },
    account: {
      accountState: "active",
      emailVerified: true,
      onboardingComplete: true,
      moderatorApprovalStatus: null,
    },
    interests: [
      INTEREST(1, "Coffee walks", "Food & drink"),
      INTEREST(2, "Film photography", "Arts"),
      INTEREST(3, "Board games", "Games"),
      INTEREST(4, "Live music", "Music"),
    ],
    organization: null,
  },
  organizer: {
    profile: {
      id: "preview-organizer",
      profilePhotoUrl: null,
      fullName: "Youssef Kamal",
      email: "youssef.preview@irlg.dev",
      role: "organizer",
      gender: "male",
      contact: "+201122334455",
      academicYear: null,
    },
    account: {
      accountState: "active",
      emailVerified: true,
      onboardingComplete: true,
      moderatorApprovalStatus: null,
    },
    interests: [],
    organization: {
      id: "preview-organization",
      organizationName: "Nile Strolls",
      organizationType: "club",
      description:
        "A student-run club for slow walks, golden-hour photos, and honest conversations along the Nile.",
      contactEmail: "hello@nilestrolls.dev",
      contactPhone: "+201001122334",
      logoUrl: null,
    },
  },
  moderator: {
    profile: {
      id: "preview-moderator",
      profilePhotoUrl: null,
      fullName: "Salma Hassan",
      email: "salma.preview@irlg.dev",
      role: "moderator",
      gender: "female",
      contact: "+201233445566",
      academicYear: null,
    },
    account: {
      accountState: "active",
      emailVerified: true,
      onboardingComplete: false,
      moderatorApprovalStatus: "approved",
    },
    interests: [],
    organization: null,
  },
  administrator: {
    profile: {
      id: "preview-administrator",
      profilePhotoUrl: null,
      fullName: "Omar El-Sayed",
      email: "omar.preview@irlg.dev",
      role: "administrator",
      gender: "male",
      contact: "+201544556677",
      academicYear: null,
    },
    account: {
      accountState: "active",
      emailVerified: true,
      onboardingComplete: false,
      moderatorApprovalStatus: null,
    },
    interests: [],
    organization: null,
  },
};

export const PREVIEW_ROLE_ORDER: UserRole[] = [
  "student",
  "organizer",
  "moderator",
  "administrator",
];
