import { useState } from "react";
import { Link } from "react-router-dom";

import SidebarIcon from "../../../shared/components/Sidebar/SidebarIcon";
import AdminPageHeader from "../components/AdminPageHeader";
import AdminTabs from "../components/AdminTabs";
import BackendSupportNotice from "../components/BackendSupportNotice";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import Notice from "../components/Notice";
import { StatusBadge } from "../components/StatusBadge";
import usePlatformSnapshot from "../hooks/usePlatformSnapshot";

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

interface ModerationRecordRow {
  target: string;
  reviewer: string;
  decision: string;
  reason: string;
  sanctions: string;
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

const MODERATION_COLUMNS: DataTableColumn<ModerationRecordRow>[] = [
  { key: "target", header: "Report target", render: (row) => row.target },
  { key: "reviewer", header: "Reviewer", render: (row) => row.reviewer },
  { key: "decision", header: "Decision", render: (row) => row.decision },
  { key: "reason", header: "Reason", render: (row) => row.reason },
  { key: "sanctions", header: "Linked sanctions", render: (row) => row.sanctions },
];

const STATISTICS = [
  { label: "Verified students", icon: "users" },
  { label: "Completed outings", icon: "check" },
  { label: "Average outing rating", icon: "star" },
  { label: "Pending moderation", icon: "flag" },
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
            Live account and moderation totals are shown first. Participation
            and outing reporting will join them when aggregation endpoints land.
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
        title="Participation and outing statistics are not available yet"
        items={[
          "Verified student totals.",
          "Completed outing totals.",
          "Average outing ratings.",
          "Pending moderation totals.",
          "Participation and attendance rows.",
          "Outing activity rows.",
          "Moderation decision records.",
        ]}
      >
        <p>
          Account and sanction counts above use the live moderation APIs. The
          remaining cards and detailed reports need dedicated aggregation
          endpoints.
        </p>
      </BackendSupportNotice>

      <div className="admin-overview__stats" aria-label="Awaiting API statistics">
        {STATISTICS.map((statistic) => (
          <div className="admin-stat" key={statistic.label}>
            <div className="admin-stat__top">
              <span className="admin-stat__label">{statistic.label}</span>
              <span className="admin-stat__icon" aria-hidden="true">
                <StatIcon kind={statistic.icon} />
              </span>
            </div>
            <strong className="admin-stat__value">—</strong>
            <div className="admin-stat__footer">
              <StatusBadge tone="neutral">Awaiting API</StatusBadge>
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
        <DataTable
          columns={MODERATION_COLUMNS}
          rows={[]}
          getRowKey={(row) => row.target + row.decision}
          caption="Moderation records report"
          emptyTitle="Moderation records are unavailable"
          emptyMessage="The backend does not expose a moderation records endpoint yet."
          minWidth={820}
        />
      )}
    </section>
  );
}

export default StatisticsPage;
