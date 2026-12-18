import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";
import type {
  AttendanceStatus,
  CreateOutingPayload,
  CreateOutingResponse,
  DiscoverOutingsParams,
  DiscoverOutingsResponse,
  HostedOutingsResponse,
  OutingDetailResponse,
  OutingHistoryResponse,
  OwnParticipationResponse,
  ParticipatingOutingsResponse,
  ParticipationActionResponse,
  ParticipationRequestsResponse,
  ParticipationStatus,
  PublicOutingsResponse,
  PublicStudentProfile,
  RecommendedOutingsResponse,
  ReportOutingPayload,
  SaveOutingResponse,
  SavedOutingsResponse,
  StudentContactConsentResponse,
  HostContactConsentResponse,
  UpdateOutingPayload,
} from "../types/outing.types";

interface UploadOutingImageResponse {
  imageUrl: string;
}

const outingPath = (outingId: string) =>
  `${ENDPOINTS.OUTINGS.LIST}/${encodeURIComponent(outingId)}`;

export const uploadOutingImage = async (file: File): Promise<string> => {
  const formData = new FormData();
  formData.append("image", file);

  const response = await api.post<UploadOutingImageResponse>(
    ENDPOINTS.OUTINGS.IMAGE,
    formData,
  );

  return response.data.imageUrl;
};

export const createOuting = async (
  payload: CreateOutingPayload,
): Promise<CreateOutingResponse> => {
  const response = await api.post<CreateOutingResponse>(
    ENDPOINTS.OUTINGS.CREATE,
    payload,
  );

  return response.data;
};

export const discoverOutings = async (
  params: DiscoverOutingsParams = {},
  signal?: AbortSignal,
): Promise<DiscoverOutingsResponse> => {
  const queryParams: Record<string, string | number | boolean> = {};

  if (params.search) queryParams.search = params.search;
  if (params.interestId) queryParams.interestId = params.interestId;
  if (params.category) queryParams.category = params.category;
  if (params.venueId) queryParams.venueId = params.venueId;
  if (params.area) queryParams.area = params.area;
  if (params.minBudget !== undefined) queryParams.minBudget = params.minBudget;
  if (params.maxBudget !== undefined) queryParams.maxBudget = params.maxBudget;
  if (params.freeOnly) queryParams.freeOnly = true;
  if (params.audience) queryParams.audience = params.audience;
  if (params.availableOnly) queryParams.availableOnly = true;
  if (params.sort) queryParams.sort = params.sort;
  if (params.startDate) queryParams.startDate = params.startDate;
  if (params.endDate) queryParams.endDate = params.endDate;
  if (params.page && params.page > 1) queryParams.page = params.page;

  const response = await api.get<DiscoverOutingsResponse>(
    ENDPOINTS.OUTINGS.LIST,
    { params: queryParams, signal },
  );

  return response.data;
};

export const getOutingDetails = async (
  outingId: string,
): Promise<OutingDetailResponse> => {
  const response = await api.get<OutingDetailResponse>(outingPath(outingId));

  return response.data;
};

export const saveOuting = async (
  outingId: string,
): Promise<SaveOutingResponse> => {
  const response = await api.put<SaveOutingResponse>(
    `${outingPath(outingId)}/save`,
  );

  return response.data;
};

export const unsaveOuting = async (outingId: string): Promise<void> => {
  await api.delete(`${outingPath(outingId)}/save`);
};

export const requestJoinOuting = async (
  outingId: string,
): Promise<ParticipationActionResponse> => {
  const response = await api.post<ParticipationActionResponse>(
    `${outingPath(outingId)}/participation`,
  );

  return response.data;
};

export const withdrawOutingParticipation = async (
  outingId: string,
): Promise<void> => {
  await api.delete(`${outingPath(outingId)}/participation`);
};

export const getRecommendedOutings = async (
  page = 1,
): Promise<RecommendedOutingsResponse> => {
  const response = await api.get<RecommendedOutingsResponse>(
    ENDPOINTS.OUTINGS.RECOMMENDED,
    { params: { page } },
  );

  return response.data;
};

export const getHostedOutings = async (
  scope: "all" | "upcoming" | "completed" | "cancelled" = "all",
  page = 1,
): Promise<HostedOutingsResponse> => {
  const response = await api.get<HostedOutingsResponse>(
    ENDPOINTS.OUTINGS.MINE,
    { params: { scope, page } },
  );

  return response.data;
};

export const getParticipatingOutings = async (
  status: "all" | "pending" | "accepted" = "accepted",
  page = 1,
): Promise<ParticipatingOutingsResponse> => {
  const response = await api.get<ParticipatingOutingsResponse>(
    ENDPOINTS.OUTINGS.PARTICIPATING,
    { params: { status, page } },
  );

  return response.data;
};

export const getOutingHistory = async (
  page = 1,
): Promise<OutingHistoryResponse> => {
  const response = await api.get<OutingHistoryResponse>(
    ENDPOINTS.OUTINGS.HISTORY,
    { params: { page } },
  );

  return response.data;
};

export const updateOuting = async (
  outingId: string,
  payload: UpdateOutingPayload,
): Promise<CreateOutingResponse> => {
  const response = await api.patch<CreateOutingResponse>(
    outingPath(outingId),
    payload,
  );

  return response.data;
};

export const cancelOuting = async (
  outingId: string,
): Promise<CreateOutingResponse> => {
  const response = await api.patch<CreateOutingResponse>(
    `${outingPath(outingId)}/cancel`,
  );

  return response.data;
};

export const completeOuting = async (
  outingId: string,
): Promise<CreateOutingResponse> => {
  const response = await api.patch<CreateOutingResponse>(
    `${outingPath(outingId)}/complete`,
  );

  return response.data;
};

export const getParticipationRequests = async (
  outingId: string,
  status?: ParticipationStatus,
): Promise<ParticipationRequestsResponse> => {
  const response = await api.get<ParticipationRequestsResponse>(
    `${outingPath(outingId)}/participation/requests`,
    {
      params: status ? { status } : undefined,
    },
  );

  return response.data;
};

export const approveParticipation = async (
  outingId: string,
  studentId: string,
): Promise<{ outingId: string; studentId: string; joinStatus: ParticipationStatus }> => {
  const response = await api.patch<{
    outingId: string;
    studentId: string;
    joinStatus: ParticipationStatus;
  }>(
    `${outingPath(outingId)}/participation/${encodeURIComponent(studentId)}/approve`,
  );

  return response.data;
};

export const rejectParticipation = async (
  outingId: string,
  studentId: string,
): Promise<{ outingId: string; studentId: string; joinStatus: ParticipationStatus }> => {
  const response = await api.patch<{
    outingId: string;
    studentId: string;
    joinStatus: ParticipationStatus;
  }>(
    `${outingPath(outingId)}/participation/${encodeURIComponent(studentId)}/reject`,
  );

  return response.data;
};

export const recordAttendance = async (
  outingId: string,
  studentId: string,
  status: Extract<AttendanceStatus, "attended" | "no_show">,
): Promise<{
  outingId: string;
  studentId: string;
  attendanceStatus: AttendanceStatus;
}> => {
  const response = await api.patch<{
    outingId: string;
    studentId: string;
    attendanceStatus: AttendanceStatus;
  }>(
    `${outingPath(outingId)}/participation/${encodeURIComponent(studentId)}/attendance`,
    { status },
  );

  return response.data;
};

export const getSavedOutings = async (
  scope: "upcoming" | "past" | "reminders" = "upcoming",
  page = 1,
): Promise<SavedOutingsResponse> => {
  const response = await api.get<SavedOutingsResponse>(
    ENDPOINTS.OUTINGS.SAVED,
    { params: { scope, page } },
  );

  return response.data;
};

export const setOutingReminder = async (
  outingId: string,
  enabled: boolean,
): Promise<{
  outingId: string;
  saved: boolean;
  reminderEnabled: boolean;
  reminderSentAt: string | null;
}> => {
  const response = await api.patch<{
    outingId: string;
    saved: boolean;
    reminderEnabled: boolean;
    reminderSentAt: string | null;
  }>(`${outingPath(outingId)}/save/reminder`, { enabled });

  return response.data;
};

export const reportOuting = async (
  payload: ReportOutingPayload,
): Promise<{ id: string; targetType: string; targetId: string }> => {
  const response = await api.post<{
    id: string;
    targetType: string;
    targetId: string;
  }>(ENDPOINTS.REPORTS.SUBMIT, payload);

  return response.data;
};

export const getPublicStudentProfile = async (
  studentId: string,
): Promise<PublicStudentProfile> => {
  const response = await api.get<{ profile: PublicStudentProfile }>(
    `${ENDPOINTS.PROFILE.STUDENT}/${encodeURIComponent(studentId)}`,
  );

  return response.data.profile;
};

export const getPublicOutings = async (): Promise<PublicOutingsResponse> => {
  const response = await api.get<PublicOutingsResponse>(
    ENDPOINTS.OUTINGS.PUBLIC,
  );

  return response.data;
};

export const getOwnOutingParticipation = async (
  outingId: string,
): Promise<OwnParticipationResponse> => {
  const response = await api.get<OwnParticipationResponse>(
    `${outingPath(outingId)}/participation`,
  );

  return response.data;
};

export const setStudentParticipationContactConsent = async (
  outingId: string,
  consent: boolean,
): Promise<StudentContactConsentResponse> => {
  const response = await api.patch<StudentContactConsentResponse>(
    `${outingPath(outingId)}/participation/contact-consent`,
    { consent },
  );

  return response.data;
};

export const setHostParticipationContactConsent = async (
  outingId: string,
  studentId: string,
  consent: boolean,
): Promise<HostContactConsentResponse> => {
  const response = await api.patch<HostContactConsentResponse>(
    `${outingPath(outingId)}/participation/${encodeURIComponent(studentId)}/contact-consent`,
    { consent },
  );

  return response.data;
};
