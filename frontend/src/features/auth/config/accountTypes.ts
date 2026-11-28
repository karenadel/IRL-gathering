import type { SignupAccountType } from "../types/auth.types";

export interface AccountTypeConfig {
  key: SignupAccountType;
  label: string;
  description: string;
  submitLabel: string;
  intro: string;
}

// The order here is the order the cards appear in.
export const ACCOUNT_TYPES: AccountTypeConfig[] = [
  {
    key: "student",
    label: "Student",
    description:
      "Join outings, host your own and meet people who share your interests.",
    submitLabel: "Create student account",
    intro: "Use your university email. You’ll verify it with a code next.",
  },
  {
    key: "organizer",
    label: "Organizer",
    description:
      "Share events and student offers for your company, club or space.",
    submitLabel: "Create organizer account",
    intro: "Create your account first. You’ll add the organization after email verification.",
  },
  {
    key: "moderator",
    label: "Moderator",
    description:
      "Review IDs, reports and announcements to keep the community safe.",
    submitLabel: "Request moderator access",
    intro: "Verify your email, then an administrator will review your request.",
  },
];
