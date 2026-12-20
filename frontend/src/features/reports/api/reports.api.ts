import api from "../../../api/client";

export type ReportTargetType = "user" | "outing" | "announcement";
export type ReportSeverity = "low" | "medium" | "high";
export type ReportStatus = "pending" | "decided" | "all";

export interface ReportReporter {
  id: string;
  fullName: string;
  email: string;
}

export interface ReportTarget {
  id: string;
  label: string;
}

export interface Report {
  id: string;
  submittedByStudentId: string;
  targetType: ReportTargetType;
  targetId: string;
  severity: ReportSeverity;
  reason: string;
  submittedAt: string;
  decisionType: "dismissed" | "resolved" | null;
  decisionReason: string | null;
  decidedByModeratorId: string | null;
  decidedAt: string | null;
  status?: "open" | "resolved";
  reporter?: ReportReporter;
  target?: ReportTarget;
}

export interface ReportSanction {
  id: string;
  type: "warning" | "suspension" | "ban";
  reason: string;
  issuedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
}

export interface ReportDetailTarget {
  id: string;
  title: string;
  type: ReportTargetType;
  description?: string | null;
  status?: string | null;
  category?: string | null;
  lifecycleState?: string | null;
  startAt?: string | null;
  endAt?: string | null;
  capacity?: number | null;
  removed?: boolean;
  host?: { id: string; fullName: string } | null;
  venue?: { id: string; name: string } | null;
  interest?: { id: string; name: string } | null;
  organization?: { id: string; name: string } | null;
  organizer?: { id: string; fullName: string; email?: string } | null;
  publishStartAt?: string | null;
  publishEndAt?: string | null;
  user?: {
    id: string;
    fullName: string;
    email: string;
    role: string;
    accountState: string;
  } | null;
}

export interface ReportDetail extends Omit<Report, "target"> {
  reporter: ReportReporter;
  target: ReportDetailTarget;
  decidedBy: { id: string; fullName: string } | null;
  sanctions: ReportSanction[];
}

export interface ReportPage {
  reports: Report[];
  page: number;
  total: number;
  hasMore: boolean;
}

export interface ReportFilters {
  targetType?: ReportTargetType | "all";
  severity?: ReportSeverity | "all";
  from?: string;
  to?: string;
  search?: string;
}

export interface SubmitReportInput {
  targetType: ReportTargetType;
  targetId: number;
  severity: ReportSeverity;
  reason: string;
}

export async function submitReport(input: SubmitReportInput) {
  const response = await api.post<
    Pick<Report, "id" | "targetType" | "targetId" | "severity" | "reason" | "submittedAt">
  >("/reports", input);
  return response.data;
}

export async function listReports(
  status: ReportStatus,
  page: number,
  filters: ReportFilters = {}
): Promise<ReportPage> {
  const response = await api.get<ReportPage>("/moderation/reports", {
    params: {
      status,
      page,
      ...(filters.targetType && filters.targetType !== "all"
        ? { targetType: filters.targetType }
        : {}),
      ...(filters.severity && filters.severity !== "all"
        ? { severity: filters.severity }
        : {}),
      ...(filters.from ? { from: filters.from } : {}),
      ...(filters.to ? { to: filters.to } : {}),
      ...(filters.search?.trim() ? { search: filters.search.trim() } : {}),
    },
  });
  return response.data;
}

export async function getReport(id: string): Promise<ReportDetail> {
  const response = await api.get<{ report: ReportDetail }>(
    `/moderation/reports/${encodeURIComponent(id)}`
  );
  return response.data.report;
}

export async function decideReport(
  id: string,
  decisionType: "dismissed" | "resolved",
  reason?: string
): Promise<Report> {
  const response = await api.patch<{ report: Report }>(
    `/moderation/reports/${encodeURIComponent(id)}/decision`,
    { decisionType, ...(reason ? { reason } : {}) }
  );
  return response.data.report;
}

export async function removeReportedAnnouncement(reportId: string): Promise<void> {
  await api.patch(
    `/moderation/reports/${encodeURIComponent(reportId)}/remove-announcement`
  );
}

export async function removeReportedOuting(reportId: string, reason: string): Promise<void> {
  await api.patch(
    `/moderation/reports/${encodeURIComponent(reportId)}/remove-outing`,
    { reason }
  );
}
