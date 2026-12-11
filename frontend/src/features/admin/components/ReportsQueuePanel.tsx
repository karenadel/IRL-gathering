import { useState } from "react";

import BackendSupportNotice from "./BackendSupportNotice";
import DataTable, { type DataTableColumn } from "./DataTable";
import ReportReviewModal from "./ReportReviewModal";
import { StatusBadge } from "./StatusBadge";

import "./admin-workflows.css";

type ReportTargetType = "account" | "outing" | "announcement";
type ReportStatusFilter = "all" | "open" | "resolved";
type ReportSeverityFilter = "all" | "low" | "medium" | "high";

interface ReportRow {
  id: string;
  targetType: ReportTargetType;
  target: string;
  reporter: string;
  severity: string;
  submittedAt: string;
  status: string;
  reason: string;
}

const ALL_REPORT_COLUMNS: DataTableColumn<ReportRow>[] = [
  {
    key: "id",
    header: "Report ID",
    render: (report) => (
      <span className="admin-table__primary">#{report.id}</span>
    ),
  },
  {
    key: "targetType",
    header: "Target type",
    render: (report) => (
      <span className="admin-table__secondary">
        {report.targetType === "account"
          ? "Reported user"
          : report.targetType === "outing"
            ? "Outing"
            : "Announcement"}
      </span>
    ),
  },
  {
    key: "target",
    header: "Reported",
    render: (report) => report.target,
  },
  {
    key: "reporter",
    header: "Reporter",
    render: (report) => report.reporter,
  },
  {
    key: "severity",
    header: "Severity",
    render: (report) => (
      <StatusBadge tone="neutral">{report.severity}</StatusBadge>
    ),
  },
  {
    key: "submittedAt",
    header: "Submitted",
    render: (report) => report.submittedAt,
  },
  {
    key: "status",
    header: "Status",
    render: (report) => (
      <StatusBadge tone="neutral">{report.status}</StatusBadge>
    ),
  },
  {
    key: "reason",
    header: "Report reason",
    render: (report) => (
      <span className="admin-table__secondary" title={report.reason}>
        {report.reason}
      </span>
    ),
  },
  {
    key: "actions",
    header: "Actions",
    render: () => (
      <button
        type="button"
        className="admin-button admin-button--small"
        disabled
        title="Report details require a backend endpoint."
      >
        View details
      </button>
    ),
  },
];

interface ReportsQueuePanelProps {
  role: "administrator" | "moderator";
}

function ReportsQueuePanel({ role }: ReportsQueuePanelProps) {
  const isModerator = role === "moderator";
  const [targetType, setTargetType] = useState<"all" | ReportTargetType>("all");
  const [status, setStatus] = useState<ReportStatusFilter>("all");
  const [severity, setSeverity] = useState<ReportSeverityFilter>("all");
  const [search, setSearch] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);

  return (
    <>
      <div className="admin-workflow-ribbon">
        <span className="admin-workflow-ribbon__step">
          <span className="admin-workflow-ribbon__dot">1</span>
          A user submits a report
        </span>
        <span className="admin-workflow-ribbon__arrow" aria-hidden="true">
          →
        </span>
        <span className="admin-workflow-ribbon__step">
          <span className="admin-workflow-ribbon__dot">2</span>
          Staff review the evidence
        </span>
        <span className="admin-workflow-ribbon__arrow" aria-hidden="true">
          →
        </span>
        <span className="admin-workflow-ribbon__step">
          <span className="admin-workflow-ribbon__dot">3</span>
          Decision, sanction or resolve
        </span>
        <span className="admin-workflow-ribbon__badge admin-preview-badge">
          Queue UI ready
        </span>
      </div>

      <BackendSupportNotice
        title="Report queue is not connected yet"
        items={
          isModerator
            ? [
                "List user-on-user reports and filter by severity, status or reporter.",
                "Open a report and inspect the reported account.",
                "Record a decision and decision reason.",
                "Resolve the report and notify the reporter.",
                "Link an issued account sanction to the report.",
              ]
            : [
                "List reports about users, outings and announcements.",
                "Open a report and inspect the reported content.",
                "Record a decision, decision reason and reviewer.",
                "Resolve the report and remove content independently of a sanction.",
                "View or issue linked account sanctions from a report.",
              ]
        }
      >
        <p>
          The database has a <code>Report</code> model, but the backend exposes
          no report routes yet.{" "}
          {isModerator
            ? "This queue is scoped to user-on-user reports; account sanctions are issued from the separate account directory."
            : "The layout, filters and review panel are ready to connect."}
        </p>
      </BackendSupportNotice>

      <div className="admin-toolbar">
        <label className="admin-field">
          <span>Search reports</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={
              isModerator
                ? "Reporter, reported account or reason"
                : "Reporter, target or reason"
            }
            maxLength={150}
            autoComplete="off"
          />
        </label>

        <label className="admin-field">
          <span>Target type</span>
          <select
            value={targetType}
            onChange={(event) =>
              setTargetType(event.target.value as "all" | ReportTargetType)
            }
          >
            <option value="all">
              {isModerator ? "Reported users" : "All report targets"}
            </option>
            <option value="account">Reported user</option>
            {!isModerator && <option value="outing">Outing</option>}
            {!isModerator && <option value="announcement">Announcement</option>}
          </select>
        </label>

        <label className="admin-field">
          <span>Report status</span>
          <select
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as ReportStatusFilter)
            }
          >
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="resolved">Resolved</option>
          </select>
        </label>

        <label className="admin-field">
          <span>Severity</span>
          <select
            value={severity}
            onChange={(event) =>
              setSeverity(event.target.value as ReportSeverityFilter)
            }
          >
            <option value="all">All severities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </label>
      </div>

      <div className="admin-preview-actions">
        <button
          type="button"
          className="admin-button"
          onClick={() => setPreviewOpen(true)}
        >
          Preview review layout
        </button>
      </div>

      <DataTable
        columns={ALL_REPORT_COLUMNS}
        rows={[]}
        getRowKey={(report) => report.id}
        caption="Submitted reports"
        emptyTitle="Report data is unavailable"
        emptyMessage={
          isModerator
            ? "The backend does not expose a reports endpoint yet. The user-on-user queue will appear here."
            : "The backend does not expose a reports endpoint yet. The queue will appear here."
        }
        minWidth={isModerator ? 1000 : 1180}
      />

      {previewOpen && (
        <ReportReviewModal
          role={role}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </>
  );
}

export default ReportsQueuePanel;
