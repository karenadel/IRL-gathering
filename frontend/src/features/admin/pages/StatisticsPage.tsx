import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import SidebarIcon from "../../../shared/components/Sidebar/SidebarIcon";
import { getAdminStatistics, getModerationArchive } from "../api/admin.api";
import AdminPageHeader from "../components/AdminPageHeader";
import AdminTabs from "../components/AdminTabs";
import BackendSupportNotice from "../components/BackendSupportNotice";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import Notice from "../components/Notice";
import { StatusBadge } from "../components/StatusBadge";
import usePlatformSnapshot from "../hooks/usePlatformSnapshot";
import type {
  AdminStatistics,
  ModerationArchive,
  ModerationDecisionRecord,
  ModerationSanctionRecord,
  ReportDecisionFilter,
  ReportSanctionFilter,
  ReportSort,
} from "../types/admin.types";
import { formatAdminDate } from "../utils/formatAdminDate";

import "../components/admin-workflows.css";
import "./admin-pages.css";

type StatisticsTab = "participation" | "outings" | "moderation";

interface ParticipationRow {
  outing: string;
  date: string;
  student: string;
  joinStatus: string;
  attendance: string;
}

interface OutingActivityRow {
  host: string;
  interest: string;
  venue: string;
  budget: string;
  capacity: string;
  participants: string;
}

const PARTICIPATION_COLUMNS: DataTableColumn<ParticipationRow>[] = [
  { key: "outing", header: "Outing", render: (row) => row.outing },
  { key: "date", header: "Date", render: (row) => row.date },
  { key: "student", header: "Student", render: (row) => row.student },
  { key: "join", header: "Join status", render: (row) => row.joinStatus },
  { key: "attendance", header: "Attendance", render: (row) => row.attendance },
];

const OUTING_COLUMNS: DataTableColumn<OutingActivityRow>[] = [
  { key: "host", header: "Host", render: (row) => row.host },
  { key: "interest", header: "Interest", render: (row) => row.interest },
  { key: "venue", header: "Venue", render: (row) => row.venue },
  { key: "budget", header: "Budget", render: (row) => row.budget },
  { key: "capacity", header: "Capacity", render: (row) => row.capacity },
  { key: "participants", header: "Participants", render: (row) => row.participants },
];

const DECISION_COLUMNS: DataTableColumn<ModerationDecisionRecord>[] = [
  { key: "report", header: "Report", render: (row) => `#${row.id}` },
  { key: "target", header: "Target", render: (row) => `${row.targetType} #${row.targetId}` },
  { key: "reporter", header: "Reporter ID", render: (row) => row.submittedByStudentId },
  { key: "submitted", header: "Submitted", render: (row) => formatAdminDate(row.submittedAt) },
  { key: "severity", header: "Severity", render: (row) => row.severity },
  { key: "reason", header: "Report reason", render: (row) => row.reason },
  { key: "decision", header: "Decision", render: (row) => row.decisionType },
  { key: "decisionReason", header: "Decision reason", render: (row) => row.decisionReason ?? "—" },
  { key: "reviewer", header: "Moderator ID", render: (row) => row.decidedByModeratorId ?? "—" },
  { key: "decided", header: "Decided", render: (row) => formatAdminDate(row.decidedAt) },
];

const SANCTION_COLUMNS: DataTableColumn<ModerationSanctionRecord>[] = [
  { key: "id", header: "Sanction", render: (row) => `#${row.id}` },
  { key: "report", header: "Linked report", render: (row) => row.reportId ? `#${row.reportId}` : "Standalone" },
  { key: "recipient", header: "Recipient ID", render: (row) => row.receivedByUserId },
  { key: "issuer", header: "Issuer ID", render: (row) => row.issuedByUserId },
  { key: "type", header: "Type", render: (row) => row.sanctionType },
  { key: "reason", header: "Reason", render: (row) => row.reason },
  { key: "issued", header: "Issued", render: (row) => formatAdminDate(row.issuedAt) },
  { key: "expires", header: "Expires", render: (row) => formatAdminDate(row.expiresAt) },
  { key: "revoked", header: "Revoked", render: (row) => formatAdminDate(row.revokedAt) },
  { key: "revoker", header: "Revoked by ID", render: (row) => row.revokedByUserId ?? "—" },
];

const STATISTICS = [
  { label: "Email-confirmed students", icon: "users", key: "verifiedStudents" },
  { label: "Completed outings", icon: "check", key: "unavailable" },
  { label: "Average outing rating", icon: "star", key: "averageOutingRating" },
  { label: "Unresolved reports", icon: "flag", key: "unresolvedReports" },
] as const;

function StatIcon({ kind }: { kind: (typeof STATISTICS)[number]["icon"] }) {
  const props = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (kind) {
    case "users":
      return (
        <svg {...props}>
          <circle cx="9" cy="8" r="3.2" />
          <path d="M3.5 20c0-3.1 2.4-5.3 5.5-5.3s5.5 2.2 5.5 5.3" />
          <path d="M16 5.2a3 3 0 0 1 0 5.6" />
          <path d="M17.5 14.8c1.9.6 3 2.2 3 4.2" />
        </svg>
      );
    case "check":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="m8.5 12.5 2.5 2.5 4.5-5" />
        </svg>
      );
    case "star":
      return (
        <svg {...props}>
          <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9Z" />
        </svg>
      );
    case "flag":
      return (
        <svg {...props}>
          <path d="M5 21V4" />
          <path d="M5 4h11l-2 3.5L16 11H5" />
        </svg>
      );
  }
}

function StatisticsPage() {
  const [tab, setTab] = useState<StatisticsTab>("participation");
  const { snapshot, isLoading, error, refetch } = usePlatformSnapshot();
  const [statistics, setStatistics] = useState<AdminStatistics | null>(null);
  const [statisticsError, setStatisticsError] = useState<string | null>(null);
  const [statisticsLoading, setStatisticsLoading] = useState(true);
  const [statisticsRefresh, setStatisticsRefresh] = useState(0);
  const [archive, setArchive] = useState<ModerationArchive | null>(null);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveRefresh, setArchiveRefresh] = useState(0);
  const [page, setPage] = useState(1);
  const [decision, setDecision] = useState<ReportDecisionFilter>("all");
  const [sanctionType, setSanctionType] = useState<ReportSanctionFilter>("all");
  const [sort, setSort] = useState<ReportSort>("newest");

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setStatisticsLoading(true);
      setStatisticsError(null);
      void getAdminStatistics().then(
        (result) => {
          if (active) setStatistics(result);
        },
        (cause: unknown) => {
          if (active) {
            setStatistics(null);
            setStatisticsError(getApiError(cause).message);
          }
        }
      ).finally(() => {
        if (active) setStatisticsLoading(false);
      });
    });
    return () => { active = false; };
  }, [statisticsRefresh]);

  useEffect(() => {
    if (tab !== "moderation") return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setArchiveLoading(true);
      setArchiveError(null);
      setArchive(null);
      void getModerationArchive({ page, decision, sanctionType, sort }).then(
        (result) => {
          if (active) setArchive(result);
        },
        (cause: unknown) => {
          if (active) setArchiveError(getApiError(cause).message);
        }
      ).finally(() => {
        if (active) setArchiveLoading(false);
      });
    });
    return () => { active = false; };
  }, [tab, page, decision, sanctionType, sort, archiveRefresh]);

  const statValue = (key: (typeof STATISTICS)[number]["key"]) => {
    if (key === "unavailable") return "—";
    if (statisticsLoading || !statistics) return "—";
    if (key === "averageOutingRating") {
      return statistics.averageOutingRating === null
        ? "No reviews yet"
        : statistics.averageOutingRating.toFixed(2);
    }
    return statistics[key];
  };

  const value = (next: number | undefined) =>
    isLoading || next === undefined ? "—" : next;

  return (
    <section className="admin-page">
      <AdminPageHeader
        title={
          <>
            Reports &amp; <em>statistics</em>
          </>
        }
        description={
          <p>
            Live account totals and B-owned statistics are shown below.
            Participation and outing reporting await their own endpoints.
          </p>
        }
      />

      {error && (
        <Notice tone="error" title="Live statistics are unavailable">
          {error}{" "}
          <button
            type="button"
            className="admin-link-button"
            onClick={() => void refetch()}
          >
            Try again
          </button>
        </Notice>
      )}
      {statisticsError && (
        <Notice tone="error" title="Managerial statistics are unavailable">
          {statisticsError}{" "}
          <button type="button" className="admin-link-button" onClick={() => setStatisticsRefresh((key) => key + 1)}>
            Try again
          </button>
        </Notice>
      )}

      <div className="admin-overview__stats" aria-label="Live platform statistics">
        <div className="admin-stat admin-stat--live">
          <div className="admin-stat__top">
            <span className="admin-stat__label">Community accounts</span>
            <span className="admin-stat__icon" aria-hidden="true">
              <SidebarIcon name="users" />
            </span>
          </div>
          <strong className="admin-stat__value">
            {value(snapshot?.totalAccounts)}
          </strong>
          <div className="admin-stat__live-row">
            <span className="admin-stat__pill">
              <strong>{value(snapshot?.students)}</strong> students
            </span>
            <span className="admin-stat__pill admin-stat__pill--lavender">
              <strong>{value(snapshot?.organizers)}</strong> organizers
            </span>
          </div>
        </div>

        <div className="admin-stat admin-stat--live admin-stat--success">
          <div className="admin-stat__top">
            <span className="admin-stat__label">Administrators</span>
            <span className="admin-stat__icon" aria-hidden="true">
              <SidebarIcon name="staff" />
            </span>
          </div>
          <strong className="admin-stat__value">
            {value(snapshot?.administrators)}
          </strong>
          <div className="admin-stat__live-row">
            <span className="admin-stat__pill admin-stat__pill--success">
              <strong>{value(snapshot?.moderators)}</strong> moderators
            </span>
          </div>
        </div>

        <div className="admin-stat admin-stat--live admin-stat--danger">
          <div className="admin-stat__top">
            <span className="admin-stat__label">Restricted accounts</span>
            <span className="admin-stat__icon" aria-hidden="true">
              <SidebarIcon name="profile" />
            </span>
          </div>
          <strong className="admin-stat__value">
            {value(snapshot?.restrictedAccounts)}
          </strong>
          <div className="admin-stat__live-row">
            <span className="admin-stat__pill admin-stat__pill--danger">
              Suspended or banned
            </span>
          </div>
        </div>

        <div className="admin-stat admin-stat--live admin-stat--warning">
          <div className="admin-stat__top">
            <span className="admin-stat__label">Active sanctions</span>
            <span className="admin-stat__icon" aria-hidden="true">
              <SidebarIcon name="reports" />
            </span>
          </div>
          <strong className="admin-stat__value">
            {value(snapshot?.activeSanctions)}
          </strong>
          <div className="admin-stat__live-row">
            <span className="admin-stat__pill admin-stat__pill--cream">
              <strong>{value(snapshot?.warnings)}</strong> warnings
            </span>
            <span className="admin-stat__pill admin-stat__pill--danger">
              <strong>{value(snapshot?.suspensions)}</strong> suspensions
            </span>
            <span className="admin-stat__pill admin-stat__pill--danger">
              <strong>{value(snapshot?.bans)}</strong> bans
            </span>
          </div>
          <div className="admin-stat__footer">
            <Link to="/admin/reports" className="admin-stat__link">
              Open sanction history →
            </Link>
          </div>
        </div>
      </div>

      <div className="admin-overview__stats" aria-label="Moderation workload">
        <div className="admin-stat">
          <div className="admin-stat__top">
            <span className="admin-stat__label">Pending applications</span>
            <span className="admin-stat__icon" aria-hidden="true">
              <SidebarIcon name="staff" />
            </span>
          </div>
          <strong className="admin-stat__value">
            {value(snapshot?.pendingApplications)}
          </strong>
          <div className="admin-stat__footer">
            <Link to="/admin/staff" className="admin-stat__link">
              Review staff queue →
            </Link>
          </div>
        </div>

        <div className="admin-stat">
          <div className="admin-stat__top">
            <span className="admin-stat__label">Sanctions recorded</span>
            <span className="admin-stat__icon" aria-hidden="true">
              <SidebarIcon name="reports" />
            </span>
          </div>
          <strong className="admin-stat__value">
            {value(snapshot?.totalSanctions)}
          </strong>
          <div className="admin-stat__live-row">
            <span className="admin-stat__pill">
              <strong>{value(snapshot?.revokedSanctions)}</strong> revoked
            </span>
          </div>
          <div className="admin-stat__footer">
            <Link to="/admin/reports" className="admin-stat__link">
              Open reports &amp; moderation →
            </Link>
          </div>
        </div>
      </div>

      <BackendSupportNotice
        title="A-owned outing and participation reporting is not available yet"
        items={[
          "Completed outing totals.",
          "Participation and attendance rows.",
          "Outing activity rows.",
        ]}
      >
        <p>
          The B-owned statistics and moderation archive use live admin endpoints.
          The remaining outing and participation reports need dedicated endpoints.
        </p>
      </BackendSupportNotice>

      <div className="admin-overview__stats" aria-label="Managerial statistics">
        {STATISTICS.map((statistic) => (
          <div className="admin-stat" key={statistic.label}>
            <div className="admin-stat__top">
              <span className="admin-stat__label">{statistic.label}</span>
              <span className="admin-stat__icon" aria-hidden="true">
                <StatIcon kind={statistic.icon} />
              </span>
            </div>
            <strong className="admin-stat__value">{statValue(statistic.key)}</strong>
            <div className="admin-stat__footer">
              <StatusBadge tone="neutral">
                {statistic.key === "unavailable"
                  ? "Awaiting A API"
                  : statisticsError
                    ? "Unavailable"
                    : statisticsLoading
                      ? "Loading"
                      : "Live database"}
              </StatusBadge>
            </div>
          </div>
        ))}
      </div>

      <div className="admin-overview__heading">
        <h2>Detailed reports</h2>
      </div>

      <AdminTabs
        tabs={[
          { id: "participation", label: "Participation & attendance" },
          { id: "outings", label: "Outing activity" },
          { id: "moderation", label: "Moderation records" },
        ]}
        active={tab}
        onChange={(next) => setTab(next as StatisticsTab)}
        label="Detailed reports"
      />

      {tab === "participation" && (
        <DataTable
          columns={PARTICIPATION_COLUMNS}
          rows={[]}
          getRowKey={(row) => row.student + row.outing}
          caption="Participation and attendance report"
          emptyTitle="Participation data is unavailable"
          emptyMessage="The backend does not expose a participation report endpoint yet."
          minWidth={780}
        />
      )}

      {tab === "outings" && (
        <DataTable
          columns={OUTING_COLUMNS}
          rows={[]}
          getRowKey={(row) => row.host + row.venue}
          caption="Outing activity report"
          emptyTitle="Outing activity data is unavailable"
          emptyMessage="The backend does not expose an outing activity report endpoint yet."
          minWidth={820}
        />
      )}

      {tab === "moderation" && (
        <>
          <div className="admin-toolbar">
            <label className="admin-field">
              <span>Decision</span>
              <select value={decision} onChange={(event) => {
                setDecision(event.target.value as ReportDecisionFilter);
                setPage(1);
              }}>
                <option value="all">All</option>
                <option value="resolved">Resolved</option>
                <option value="dismissed">Dismissed</option>
              </select>
            </label>
            <label className="admin-field">
              <span>Sanction type</span>
              <select value={sanctionType} onChange={(event) => {
                setSanctionType(event.target.value as ReportSanctionFilter);
                setPage(1);
              }}>
                <option value="all">All</option>
                <option value="warning">Warning</option>
                <option value="suspension">Suspension</option>
                <option value="ban">Ban</option>
              </select>
            </label>
            <label className="admin-field">
              <span>Sort by date</span>
              <select value={sort} onChange={(event) => {
                setSort(event.target.value as ReportSort);
                setPage(1);
              }}>
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </label>
          </div>
          <p>Decision and sanction filters apply to their respective tables. Each table has its own total and shares this page number.</p>
          {archiveError && (
            <Notice tone="error" title="Moderation archive is unavailable">
              {archiveError}{" "}
              <button type="button" className="admin-link-button" onClick={() => setArchiveRefresh((key) => key + 1)}>
                Try again
              </button>
            </Notice>
          )}
          <h3>Report decisions ({archive?.decisionTotal ?? "—"})</h3>
          <DataTable
            columns={DECISION_COLUMNS}
            rows={archive?.decisions ?? []}
            getRowKey={(row) => row.id}
            caption="Decided reports, including deleted-account history"
            isLoading={archiveLoading}
            emptyTitle={archiveError ? "Archive unavailable" : "No decisions on this page"}
            emptyMessage={archiveError ? "Retry to load the archive." : "No decided reports match this filter and page."}
            minWidth={1200}
          />
          <h3>Account sanctions ({archive?.sanctionTotal ?? "—"})</h3>
          <DataTable
            columns={SANCTION_COLUMNS}
            rows={archive?.sanctions ?? []}
            getRowKey={(row) => row.id}
            caption="Account sanctions, including standalone sanctions"
            isLoading={archiveLoading}
            emptyTitle={archiveError ? "Archive unavailable" : "No sanctions on this page"}
            emptyMessage={archiveError ? "Retry to load the archive." : "No sanctions match this filter and page."}
            minWidth={1200}
          />
          {!archiveError && archive && (
            <div className="admin-toolbar" aria-label="Moderation archive pages">
              <button type="button" className="admin-button admin-button--small" disabled={page <= 1 || archiveLoading} onClick={() => setPage((current) => current - 1)}>
                Previous
              </button>
              <span>Page {archive.page} · {archive.pageSize} per table</span>
              <button type="button" className="admin-button admin-button--small" disabled={archiveLoading || page * archive.pageSize >= Math.max(archive.decisionTotal, archive.sanctionTotal)} onClick={() => setPage((current) => current + 1)}>
                Next
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default StatisticsPage;
