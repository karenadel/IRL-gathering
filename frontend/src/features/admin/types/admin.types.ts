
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

export type AccountRoleFilter = "all" | "student" | "organizer" | "moderator";

export type AccountStateFilter = "all" | AccountState | "deleted";

export type ModeratorStatusFilter = ModeratorApprovalStatus | "all";

export interface AccountDirectoryEntry {
  id: string;
  fullName: string;
  email: string;
  role: DirectoryRole;
  accountState: AccountState;
  moderatorApprovalStatus: ModeratorApprovalStatus | null;
  deletedAt: string | null;
}

/**
 * Administrator-only account detail (`GET /api/admin/accounts/:userId`). It is
 * a standalone shape: the endpoint returns the moderator approval status nested
 * under `moderator`, not as a top-level directory field.
 */
export interface AccountDetail {
  id: string;
  fullName: string;
  email: string;
  deletedAt: string | null;
  contact: string;
  gender: StaffGender;
  role: UserRole;
  accountState: AccountState;
  deactivationReason: string | null;
  deactivatedAt: string | null;
  deactivatedByAdminId: string | null;
  createdAt: string;
  emailVerifiedAt: string | null;
  deletedByAdminId: string | null;
  student: {
    academicYear: number;
    budgetPreference: string | null;
    onboardingCompletedAt: string | null;
  } | null;
  organizer: {
    organization: { id: string; name: string; type: string; logoUrl: string | null } | null;
  } | null;
  moderator: {
    approvalStatus: ModeratorApprovalStatus;
    requestedAt: string;
    decidedAt: string | null;
    decisionReason: string | null;
    createdByAdminId: string | null;
  } | null;
  administrator: { createdByAdminId: string | null; isAbsolute: boolean } | null;
  counts: {
    reportsAgainst: number;
    activeSanctions: number;
    completedOutings: number;
  };
}

export interface AdministratorEntry {
  id: string;
  fullName: string;
  email: string;
  accountState: AccountState;
  deletedAt: string | null;
  isAbsolute: boolean;
  createdAt: string;
  createdByAdminId: string | null;
}

export interface AdministratorListResponse {
  administrators: AdministratorEntry[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}

export type AccountSanctionType = "warning" | "suspension" | "ban";

export interface AdminStatistics {
  verifiedStudents: number;
  averageOutingRating: number | null;
  unresolvedReports: number;
  verifiedOrganizers: number;
  publishedAnnouncements: number;
  reviewsWritten: number;
  questCompletions: number;
  badgesAwarded: number;
  completedOutings: number;
}

export interface QuestReportRow {
  id: string;
  name: string;
  type: string;
  badge: string | null;
  state: string;
  completions: number;
  pointsAwarded: number;
}

export interface ReviewReportRow {
  outingId: string;
  outing: string;
  reviewCount: number;
  averageRating: number | null;
  memoryCount: number;
}

export type ReportDecisionFilter = "all" | "resolved" | "dismissed";
export type ReportSanctionFilter = "all" | AccountSanctionType;
export type ReportSort = "newest" | "oldest";

export interface ModerationDecisionRecord {
  id: string;
  submittedByStudentId: string;
  targetType: "user" | "outing" | "announcement";
  targetId: string;
  submittedAt: string;
  severity: string;
  reason: string;
  decisionType: Exclude<ReportDecisionFilter, "all">;
  decisionReason: string | null;
  decidedAt: string;
  decidedByModeratorId: string | null;
}

export interface ModerationSanctionRecord {
  id: string;
  reportId: string | null;
  receivedByUserId: string;
  issuedByUserId: string;
  revokedByUserId: string | null;
  sanctionType: AccountSanctionType;
  reason: string;
  issuedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}

export interface ModerationArchive {
  decisions: ModerationDecisionRecord[];
  sanctions: ModerationSanctionRecord[];
  page: number;
  pageSize: number;
  decisionTotal: number;
  sanctionTotal: number;
}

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
  accountState: AccountState;
  status: ModeratorApprovalStatus;
  requestedAt: string;
  decidedAt: string | null;
  decisionReason: string | null;
}

/**
 * Account state is returned with every application by the backend, so this is
 * the same shape as `ModeratorRequest`.
 */
export type ModeratorStaff = ModeratorRequest;

export interface AccountListResponse {
  users: AccountDirectoryEntry[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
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
  isActive: boolean;
}

/** Venue as returned by the administrator venue endpoints. */
export interface AdminVenue {
  id: string;
  name: string;
  generalArea: string | null;
  address: string;
  locationLink: string | null;
  isActive: boolean;
  createdByStudentId?: string | null;
  createdByAdminId?: string | null;
  createdAt?: string | null;
}

export interface CreateVenueInput {
  name: string;
  generalArea?: string;
  address: string;
  locationLink?: string;
}

export interface UpdateVenueInput {
  name?: string;
  generalArea?: string | null;
  address?: string;
  locationLink?: string | null;
}

export type StaffRole = "moderator" | "administrator";
export type StaffGender = "female" | "male";

export interface CreateStaffInput {
  fullName: string;
  email: string;
  role: StaffRole;
  contact: string;
  gender: StaffGender;
}

export interface UpdateStaffInput {
  fullName?: string;
  email?: string;
  contact?: string;
  gender?: StaffGender;
}

export interface StaffEditTarget {
  id: string;
  fullName: string;
  email: string;
  role: StaffRole;
}

export interface StaffAccount {
  id: string;
  fullName: string;
  email: string;
  contact: string;
  gender: StaffGender;
  role: StaffRole;
  accountState: AccountState;
  emailVerifiedAt: string | null;
  createdAt: string;
  deletedAt: string | null;
  moderator: {
    approvalStatus: ModeratorApprovalStatus;
    requestedAt: string;
    decidedAt: string | null;
    decisionReason: string | null;
    createdByAdminId: string | null;
    decidedByAdminId?: string | null;
  } | null;
  administrator: {
    isAbsolute: boolean;
    createdByAdminId: string | null;
  } | null;
}

export interface CreateStaffResponse {
  user: StaffAccount;
  invitation: { status: "sent" | "failed" };
}

export interface StaffAccountResponse {
  user: StaffAccount;
}

export interface ResendStaffInviteResponse {
  invitation: { status: "sent" | "failed" };
}

export interface AccountStateResponse {
  id: string;
  accountState: AccountState;
}

export interface ParticipationReportRow {
  outingId: string;
  outingTitle: string;
  outingStartAt: string;
  studentId: string;
  studentName: string;
  joinStatus: "pending" | "accepted" | "rejected";
  attendanceStatus: "not_recorded" | "attended" | "no_show";
  requestedAt: string;
}

export interface ParticipationReportPage {
  participations: ParticipationReportRow[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}

export interface OutingActivityRow {
  outingId: string;
  outingTitle: string;
  hostId: string;
  hostName: string;
  interestId: string;
  interestName: string;
  venueId: string;
  venueName: string;
  outingDate: string;
  budgetPerPerson: number | null;
  capacity: number;
  acceptedParticipants: number;
  confirmedAttendances: number;
  status: "open" | "completed" | "cancelled";
}

export interface OutingActivityPage {
  outings: OutingActivityRow[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}
