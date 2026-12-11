import type { OrganizationType } from "../../onboarding/types/onboarding.types";

export interface Organization {
  id: string;
  organizationName: string;
  organizationType: OrganizationType;
  description: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  logoUrl: string | null;
}

export interface UpdateOrganizationPayload {
  organizationName: string;
  organizationType: OrganizationType;
  description: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
}

export interface LogoUploadResponse {
  logoUrl: string;
}

export interface GetMyOrganizationResponse {
  organization: Organization;
}

export interface UpdateOrganizationResponse {
  organization: Organization;
}