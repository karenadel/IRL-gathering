import type {
  AccountState,
  ModeratorApprovalStatus,
  UserRole,
} from "../../auth/types/auth.types";

/** Roles that can appear in the account directory. Administrators are managed
 * separately and are intentionally excluded from the moderation user endpoint. */
export type DirectoryRole = Extract<
  UserRole,
  "student" | "organizer" | "moderator"
>;

export type AccountRoleFilter = "all" | "student" | "organizer";

export type AccountStateFilter = "all" | AccountState;

export type ModeratorStatusFilter = ModeratorApprovalStatus | "all";

export interface AccountDirectoryEntry {
  id: string;
  fullName: string;
  email: string;
  role: DirectoryRole;
  accountState: AccountState;
  moderatorApprovalStatus: ModeratorApprovalStatus | null;
}

export type AccountSanctionType = "warning" | "suspension" | "ban";

export interface AccountSanction {
  id: string;
  receivedByUserId: string;
  issuedByUserId: string;
  revokedByUserId: string | null;
  reportId: string | null;
  type: AccountSanctionType;
  reason: string;
  issuedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}

export interface ModeratorRequest {
  userId: string;
  fullName: string;
  email: string;
  status: ModeratorApprovalStatus;
  requestedAt: string;
  decidedAt: string | null;
  decisionReason: string | null;
}

/** A moderator application enriched with the account state from the
 * moderation user directory. The state can be null if the moderator is not
 * present in the first 50 directory results. */
export interface ModeratorStaff extends ModeratorRequest {
  accountState: AccountState | null;
}

export interface AccountListResponse {
  users: AccountDirectoryEntry[];
}

export interface SanctionListResponse {
  sanctions: AccountSanction[];
}

export interface SanctionResponse {
  sanction: AccountSanction;
}

export interface ModeratorRequestListResponse {
  requests: ModeratorRequest[];
}

export interface ModeratorDecisionResponse {
  request: {
    userId: string;
    status: ModeratorApprovalStatus;
    decidedAt: string;
    decisionReason: string | null;
  };
}

export type ModeratorDecision = "approved" | "rejected";

/** Catalog interest as returned by GET /api/interests. */
export interface AdminInterest {
  id: string;
  name: string;
  category: string | null;
  isCustom: boolean;
  canDelete: boolean;
}

/** Venue as returned by the administrator venue endpoints. */
export interface AdminVenue {
  id: string;
  name: string;
  generalArea: string | null;
  address: string;
  locationLink: string | null;
}

export interface CreateVenueInput {
  name: string;
  generalArea?: string;
  address: string;
  locationLink?: string;
}
