import type { Gender, UserRole } from "../../auth/types/auth.types";

export interface RolePresentation {
  label: string;
  tagline: string;
  capabilities: string;
  workspaceLabel: string;
  workspacePath: string;
  previewWorkspacePath: string;
}

export const ROLE_PRESENTATION: Record<UserRole, RolePresentation> = {
  student: {
    label: "Student",
    tagline: "Campus life, curated around the things you actually enjoy.",
    capabilities: "Discover outings and join the ones that feel right.",
    workspaceLabel: "Your home",
    workspacePath: "/home",
    previewWorkspacePath: "/",
  },
  organizer: {
    label: "Organizer",
    tagline: "Bring people together around something worth showing up for.",
    capabilities: "Publish announcements and manage your organization.",
    workspaceLabel: "Announcements",
    workspacePath: "/organizer/announcements",
    previewWorkspacePath: "/preview/organizer/announcements",
  },
  moderator: {
    label: "Moderator",
    tagline: "Keep the community safe, welcoming, and genuinely human.",
    capabilities: "Review reports, venues, outings, and announcements.",
    workspaceLabel: "Moderator workspace",
    workspacePath: "/moderator/overview",
    previewWorkspacePath: "/preview/moderator/overview",
  },
  administrator: {
    label: "Administrator",
    tagline: "Steward the platform so every gathering starts on solid ground.",
    capabilities: "Manage accounts, staff, interests, venues, and statistics.",
    workspaceLabel: "Admin workspace",
    workspacePath: "/admin/overview",
    previewWorkspacePath: "/preview/admin/overview",
  },
};

export const GENDER_LABELS: Record<Gender, string> = {
  female: "Female",
  male: "Male",
  prefer_not_to_say: "Prefer not to say",
};

export const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: "female", label: GENDER_LABELS.female },
  { value: "male", label: GENDER_LABELS.male },
  { value: "prefer_not_to_say", label: GENDER_LABELS.prefer_not_to_say },
];

/**
 * The backend keeps academic years between Foundation (0) and Year 5.
 * The labels mirror the student onboarding scale.
 */
export const ACADEMIC_YEAR_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: "Foundation year" },
  { value: 1, label: "Year 1" },
  { value: 2, label: "Year 2" },
  { value: 3, label: "Year 3" },
  { value: 4, label: "Year 4" },
  { value: 5, label: "Year 5" },
];

export function academicYearLabel(year: number | null): string {
  if (year === null) return "Not provided";
  return (
    ACADEMIC_YEAR_OPTIONS.find((option) => option.value === year)?.label ??
    `Year ${year}`
  );
}
