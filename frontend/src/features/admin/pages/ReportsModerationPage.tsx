import AdminPageHeader from "../components/AdminPageHeader";
import BackendSupportNotice from "../components/BackendSupportNotice";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import { StatusBadge } from "../components/StatusBadge";

import "./admin-pages.css";

interface ReportRow {
  id: string;
  targetType: "outing" | "announcement";
  target: string;
  reporter: string;
  severity: string;
  submittedAt: string;
  status: string;
  reason: string;
}

/**
 * Report review is not available yet: the backend has no report routes.
 * The table below intentionally renders no rows instead of mock reports.
 */
function ReportsModerationPage() {
  const columns: DataTableColumn<ReportRow>[] = [
    {
      key: "id",
      header: "Report ID",
      render: (report) => <span className="admin-table__primary">#{report.id}</span>,
    },
    {
      key: "targetType",
      header: "Target type",
      render: (report) => (
        <span className="admin-table__secondary">
          {report.targetType === "outing" ? "Outing" : "Announcement"}
        </span>
      ),
    },
    {
      key: "target",
      header: "Target",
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
      render: (report) => <StatusBadge tone="neutral">{report.severity}</StatusBadge>,
    },
    {
      key: "submittedAt",
      header: "Submitted",
      render: (report) => report.submittedAt,
    },
    {
      key: "status",
      header: "Status",
      render: (report) => <StatusBadge tone="neutral">{report.status}</StatusBadge>,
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

  return (
    <section className="admin-page">
      <AdminPageHeader
        title={
          <>
            Reports &amp; <em>moderation</em>
          </>
        }
        description="Review reports against outings and announcements, inspect the reported content, and record a decision. Report data is not available until the backend exposes report endpoints."
      />

      <BackendSupportNotice
        title="Report moderation is not available yet"
        items={[
          "List and filter submitted reports.",
          "Open a report and inspect the reported outing or announcement.",
          "Record a decision, decision reason and reviewer.",
          "Resolve the report after a decision.",
          "Remove a reported outing or announcement independently of any sanction.",
          "View or issue linked account sanctions from a report.",
        ]}
      >
        <p>
          The database has a <code>Report</code> model, but the backend exposes
          no report routes. No report rows, decisions or sanctions are shown
          here because the frontend cannot retrieve them.
        </p>
      </BackendSupportNotice>

      <div className="admin-toolbar">
        <label className="admin-field">
          <span>Target type</span>
          <select disabled defaultValue="all">
            <option value="all">Outing and announcement reports</option>
          </select>
        </label>

        <label className="admin-field">
          <span>Report status</span>
          <select disabled defaultValue="all">
            <option value="all">All statuses</option>
          </select>
        </label>

        <label className="admin-field">
          <span>Severity</span>
          <select disabled defaultValue="all">
            <option value="all">All severities</option>
          </select>
        </label>
      </div>

      <p className="admin-table-hint">
        These controls are disabled because the backend does not yet expose
        report filtering.
      </p>

      <DataTable
        columns={columns}
        rows={[]}
        getRowKey={(report) => report.id}
        caption="Submitted reports"
        emptyTitle="Report data is unavailable"
        emptyMessage="The backend does not expose a reports endpoint yet, so no reports can be displayed."
        minWidth={1100}
      />
    </section>
  );
}

export default ReportsModerationPage;
