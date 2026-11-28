export type OrganizationType = "company" | "club" | "space" | "nonprofit" | "other";

export interface OrganizationProfileData {
  organizationName: string;
  organizationType: OrganizationType;
  description: string;
  contactPhone: string; // "+20" followed by 10 digits
  contactEmail: string;
  logo: File | null;
}
