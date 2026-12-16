import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";

import type {
  AccountDetail,
  AccountListResponse,
  AdministratorListResponse,
  AccountSanction,
  AccountSanctionType,
  AccountStateFilter,
  AdminStatistics,
  QuestReportRow,
  ReviewReportRow,
  AdminInterest,
  AdminVenue,
  CreateStaffInput,
  CreateStaffResponse,
  CreateVenueInput,
  AccountStateResponse,
  OutingActivityPage,
  ParticipationReportPage,
  StaffAccountResponse,
  UpdateStaffInput,
  UpdateVenueInput,
  ModerationArchive,
  ModeratorDecision,
  ModeratorDecisionResponse,
  ModeratorRequest,
  ModeratorRequestListResponse,
  ModeratorStatusFilter,
  ResendStaffInviteResponse,
  ReportDecisionFilter,
  ReportSanctionFilter,
  ReportSort,
  SanctionListResponse,
  SanctionResponse,
} from "../types/admin.types";

const USERS_BASE = ENDPOINTS.MODERATION.USERS;
const SANCTIONS_BASE = ENDPOINTS.MODERATION.ACCOUNT_SANCTIONS;
const ACCOUNTS_BASE = ENDPOINTS.ADMIN.ACCOUNTS;
const MODERATOR_REQUESTS_BASE = ENDPOINTS.ADMIN.MODERATOR_REQUESTS;
const VENUES_BASE = ENDPOINTS.ADMIN.VENUES;

interface PlatformStatisticsResponse {
  verifiedStudents: number;
  averageOutingRating: number | null;
  unresolvedReports: number;
  verifiedOrganizers: number;
  publishedAnnouncements: number;
  reviewsWritten: number;
  questCompletions: number;
  badgesAwarded: number;
}

interface OutingStatisticsResponse {
  completedOutings: number;
}

export const getAdminStatistics = async (): Promise<AdminStatistics> => {
  const [statisticsResponse, outingStatisticsResponse] = await Promise.all([
    api.get<PlatformStatisticsResponse>("/admin/statistics"),
    api.get<OutingStatisticsResponse>("/admin/statistics/outings"),
  ]);
  return {
    ...statisticsResponse.data,
    completedOutings: outingStatisticsResponse.data.completedOutings,
  };
};

export const getQuestPerformanceReport = async (
  sort: "completions" | "points" | "name"
): Promise<QuestReportRow[]> => {
  const response = await api.get<{ rows: QuestReportRow[] }>("/admin/reports/quests", { params: { sort } });
  return response.data.rows;
};

export const getReviewActivityReport = async (
  sort: "count" | "rating" | "name"
): Promise<ReviewReportRow[]> => {
  const response = await api.get<{ rows: ReviewReportRow[] }>("/admin/reports/reviews", { params: { sort } });
  return response.data.rows;
};

export const getModerationArchive = async (params: {
  page: number;
  decision: ReportDecisionFilter;
  sanctionType: ReportSanctionFilter;
  sort: ReportSort;
}): Promise<ModerationArchive> => {
  const response = await api.get<ModerationArchive>("/admin/reports/moderation", { params });
  return response.data;
};

export const listAdministrators = async (
  search: string,
  page = 1
): Promise<AdministratorListResponse> => {
  const response = await api.get<AdministratorListResponse>(
    "/admin/administrators",
    { params: { ...(search.trim() ? { search: search.trim() } : {}), page } }
  );
  return response.data;
};

export const issueAccountSanction = async (
  userId: string,
  type: AccountSanctionType,
  reason: string
): Promise<AccountSanction> => {
  const response = await api.post<SanctionResponse>(
    `${USERS_BASE}/${encodeURIComponent(userId)}/account-sanctions`,
    { type, reason }
  );
  return response.data.sanction;
};

export const getAccountDetail = async (userId: string): Promise<AccountDetail> => {
  const response = await api.get<{ account: AccountDetail }>(
    `${ACCOUNTS_BASE}/${encodeURIComponent(userId)}`
  );
  return response.data.account;
};

/** Soft deletion; the server verifies the owner password and actor eligibility. */
export const deleteAccount = async (
  userId: string,
  deletionPassword: string
): Promise<void> => {
  await api.delete(`${ACCOUNTS_BASE}/${encodeURIComponent(userId)}`, {
    data: { deletionPassword },
  });
};

export const changeAccountState = async (
  userId: string,
  action: "deactivate" | "activate",
  reason?: string
): Promise<{ id: string; accountState: "deactivated" | "active" }> => {
  const response = await api.post<{ id: string; accountState: "deactivated" | "active" }>(
    `${ACCOUNTS_BASE}/${encodeURIComponent(userId)}/${action}`,
    action === "deactivate" ? { reason } : {}
  );
  return response.data;
};

interface ListAccountsParams {
  search?: string;
  role?: "student" | "organizer" | "moderator" | "all";
  state?: AccountStateFilter;
  page?: number;
}

export const listAccountsPage = async (
  params: ListAccountsParams = {}
): Promise<AccountListResponse> => {
  const response = await api.get<AccountListResponse>(USERS_BASE, {
    params: {
      ...(params.search?.trim() ? { search: params.search.trim() } : {}),
      ...(params.role && params.role !== "all" ? { role: params.role } : {}),
      ...(params.state && params.state !== "all"
        ? { state: params.state }
        : {}),
      ...(params.page ? { page: params.page } : {}),
    },
  });

  return response.data;
};

export const listAccountSanctions = async (
  userId: string,
  status: "active" | "revoked" | "all" = "all"
): Promise<AccountSanction[]> => {
  const response = await api.get<SanctionListResponse>(SANCTIONS_BASE, {
    params: { userId, status },
  });

  return response.data.sanctions;
};

/**
 * Platform-wide sanction feed. The moderation endpoint returns every sanction
 * when `userId` is omitted; both approved moderators and administrators may
 * read it. This is the data source for the moderation history tab.
 */
export const listPlatformSanctions = async (
  status: "active" | "revoked" | "all" = "all"
): Promise<AccountSanction[]> => {
  const response = await api.get<SanctionListResponse>(SANCTIONS_BASE, {
    params: { status },
  });

  return response.data.sanctions;
};

export const revokeAccountSanction = async (
  sanctionId: string
): Promise<AccountSanction> => {
  const response = await api.post<SanctionResponse>(
    `${SANCTIONS_BASE}/${encodeURIComponent(sanctionId)}/revoke`
  );

  return response.data.sanction;
};

export const listModeratorRequests = async (
  status: ModeratorStatusFilter = "pending"
): Promise<ModeratorRequest[]> => {
  const response = await api.get<ModeratorRequestListResponse>(
    MODERATOR_REQUESTS_BASE,
    { params: { status } }
  );

  return response.data.requests;
};

export const decideModeratorRequest = async (
  userId: string,
  decision: ModeratorDecision
): Promise<ModeratorDecisionResponse["request"]> => {
  const response = await api.post<ModeratorDecisionResponse>(
    `${MODERATOR_REQUESTS_BASE}/${encodeURIComponent(userId)}/decision`,
    { decision }
  );

  return response.data.request;
};

/** The interest catalog is shared with students and administrators. */
export const listAdminInterests = async (): Promise<AdminInterest[]> => {
  const response = await api.get<{ interests: AdminInterest[] }>(
    ENDPOINTS.INTERESTS.LIST
  );

  return response.data.interests;
};

export const createAdminInterest = async (
  name: string,
  category?: string
): Promise<AdminInterest> => {
  const response = await api.post<AdminInterest>("/admin/interests", {
    name,
    ...(category?.trim() ? { category } : {}),
  });
  return response.data;
};

export const setAdminInterestAvailability = async (id: string, isActive: boolean): Promise<void> => {
  await api.patch(`/admin/interests/${encodeURIComponent(id)}/availability`, { isActive });
};

export const updateAdminInterest = async (
  id: string,
  input: { name?: string; category?: string | null }
): Promise<AdminInterest> => {
  const response = await api.patch<AdminInterest>(
    `/admin/interests/${encodeURIComponent(id)}`,
    input
  );
  return response.data;
};

export const listAdminVenues = async (): Promise<AdminVenue[]> => {
  const response = await api.get<{ venues: AdminVenue[] }>(VENUES_BASE);

  return response.data.venues;
};

/** Creates a venue through the existing administrator venue endpoint. */
export const createAdminVenue = async (
  input: CreateVenueInput
): Promise<AdminVenue> => {
  const response = await api.post<AdminVenue>(VENUES_BASE, input);

  return response.data;
};

export const setAdminVenueAvailability = async (id: string, isActive: boolean): Promise<void> => {
  await api.patch(`${VENUES_BASE}/${encodeURIComponent(id)}/availability`, { isActive });
};

export const updateAdminVenue = async (
  id: string,
  input: UpdateVenueInput
): Promise<AdminVenue> => {
  const response = await api.patch<AdminVenue>(
    `${VENUES_BASE}/${encodeURIComponent(id)}`,
    input
  );
  return response.data;
};

export const createStaff = async (
  input: CreateStaffInput
): Promise<CreateStaffResponse> => {
  const response = await api.post<CreateStaffResponse>("/admin/staff", input);
  return response.data;
};

export const updateStaff = async (
  userId: string,
  input: UpdateStaffInput
): Promise<StaffAccountResponse> => {
  const response = await api.patch<StaffAccountResponse>(
    `/admin/staff/${encodeURIComponent(userId)}`,
    input
  );
  return response.data;
};

export const resendStaffInvite = async (
  userId: string
): Promise<ResendStaffInviteResponse> => {
  const response = await api.post<ResendStaffInviteResponse>(
    `/admin/staff/${encodeURIComponent(userId)}/resend-invite`
  );
  return response.data;
};

export const deactivateAdminAccount = async (
  userId: string,
  reason: string
): Promise<AccountStateResponse> => {
  const response = await api.post<AccountStateResponse>(
    `${ACCOUNTS_BASE}/${encodeURIComponent(userId)}/deactivate`,
    { reason }
  );
  return response.data;
};

export const activateAdminAccount = async (
  userId: string,
  reason?: string
): Promise<AccountStateResponse> => {
  const response = await api.post<AccountStateResponse>(
    `${ACCOUNTS_BASE}/${encodeURIComponent(userId)}/activate`,
    reason ? { reason } : undefined
  );
  return response.data;
};

interface ParticipationReportApiRow {
  outingId: string;
  outingTitle: string;
  outingDate: string;
  studentId: string;
  studentName: string;
  requestedAt: string;
  joinStatus: "pending" | "accepted" | "rejected";
  attendanceStatus: "not_recorded" | "attended" | "no_show";
}

interface ParticipationReportApiResponse {
  groupBy: "none" | "outing";
  rows: ParticipationReportApiRow[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export const getParticipationReport = async (params: {
  page?: number;
  from?: string;
  to?: string;
  joinStatus?: "pending" | "accepted" | "rejected" | "all";
  attendanceStatus?: "not_recorded" | "attended" | "no_show" | "all";
}): Promise<ParticipationReportPage> => {
  const response = await api.get<ParticipationReportApiResponse>(
    "/admin/reports/participation",
    {
      params: {
        page: params.page ?? 1,
        ...(params.from ? { from: params.from } : {}),
        ...(params.to ? { to: params.to } : {}),
        ...(params.joinStatus && params.joinStatus !== "all"
          ? { joinStatus: params.joinStatus }
          : {}),
        ...(params.attendanceStatus && params.attendanceStatus !== "all"
          ? { attendanceStatus: params.attendanceStatus }
          : {}),
      },
    }
  );
  const { rows, pagination } = response.data;
  return {
    participations: rows.map((row) => ({
      outingId: row.outingId,
      outingTitle: row.outingTitle,
      outingStartAt: row.outingDate,
      studentId: row.studentId,
      studentName: row.studentName,
      joinStatus: row.joinStatus,
      attendanceStatus: row.attendanceStatus,
      requestedAt: row.requestedAt,
    })),
    page: pagination.page,
    pageSize: pagination.pageSize,
    total: pagination.totalItems,
    hasMore: pagination.page < pagination.totalPages,
  };
};

interface OutingActivityReportApiRow {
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

interface OutingActivityReportApiResponse {
  groupBy: "none" | "interest";
  rows: OutingActivityReportApiRow[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export const getOutingActivityReport = async (params: {
  page?: number;
  from?: string;
  to?: string;
  status?: "open" | "cancelled" | "completed" | "all";
  interestId?: string;
}): Promise<OutingActivityPage> => {
  const response = await api.get<OutingActivityReportApiResponse>(
    "/admin/reports/outings",
    {
      params: {
        page: params.page ?? 1,
        ...(params.from ? { from: params.from } : {}),
        ...(params.to ? { to: params.to } : {}),
        ...(params.status && params.status !== "all"
          ? { status: params.status }
          : {}),
        ...(params.interestId ? { interestId: params.interestId } : {}),
      },
    }
  );
  const { rows, pagination } = response.data;
  return {
    outings: rows,
    page: pagination.page,
    pageSize: pagination.pageSize,
    total: pagination.totalItems,
    hasMore: pagination.page < pagination.totalPages,
  };
};
