import api from "../../../api/client";

export type ReportTargetType = "user" | "outing" | "announcement";
export type ReportSeverity = "low" | "medium" | "high";
export type ReportStatus = "pending" | "decided" | "all";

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
}

export interface ReportPage {
  reports: Report[];
  page: number;
  total: number;
  hasMore: boolean;
}

export interface SubmitReportInput {
  targetType: ReportTargetType;
  targetId: number;
  severity: ReportSeverity;
  reason: string;
}

export async function submitReport(input: SubmitReportInput) {
  const response = await api.post<Pick<Report, "id" | "targetType" | "targetId" | "severity" | "reason" | "submittedAt">>(
    "/reports",
    input
  );
  return response.data;
}

export async function listReports(status: ReportStatus, page: number): Promise<ReportPage> {
  const response = await api.get<ReportPage>("/moderation/reports", { params: { status, page } });
  return response.data;
}

export async function decideReport(id: string, decisionType: "dismissed" | "resolved", reason?: string): Promise<Report> {
  const response = await api.patch<{ report: Report }>(
    `/moderation/reports/${encodeURIComponent(id)}/decision`,
    { decisionType, ...(reason ? { reason } : {}) }
  );
  return response.data.report;
}

export async function removeReportedAnnouncement(id: string): Promise<void> {
  await api.patch(`/moderation/reports/${encodeURIComponent(id)}/remove-announcement`);
}
