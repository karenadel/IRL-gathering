import type { OrganizationType } from "../types/onboarding.types";

export const ORGANIZATION_TYPES: { value: OrganizationType; label: string }[] = [
  { value: "company", label: "Company" },
  { value: "club", label: "Club or society" },
  { value: "space", label: "Venue or space" },
  { value: "nonprofit", label: "Non-profit" },
  { value: "other", label: "Other" },
];
