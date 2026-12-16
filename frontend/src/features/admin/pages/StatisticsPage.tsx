import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import SidebarIcon from "../../../shared/components/Sidebar/SidebarIcon";
import {
  getAdminStatistics, getModerationArchive, getOutingActivityReport,
  getParticipationReport, getQuestPerformanceReport, getReviewActivityReport,
} from "../api/admin.api";
import AdminPageHeader from "../components/AdminPageHeader";
import AdminTabs from "../components/AdminTabs";
import DataTable, { type DataTableColumn } from "../components/DataTable";
import Notice from "../components/Notice";
import { StatusBadge } from "../components/StatusBadge";
import usePlatformSnapshot from "../hooks/usePlatformSnapshot";
import type {
  AdminStatistics,
  QuestReportRow,
  ReviewReportRow,
  ModerationArchive,
  ModerationDecisionRecord,
  ModerationSanctionRecord,
  OutingActivityPage,
  OutingActivityRow,
  ParticipationReportPage,
  ParticipationReportRow,
  ReportDecisionFilter,
  ReportSanctionFilter,
  ReportSort,
} from "../types/admin.types";
import { formatAdminDate } from "../utils/formatAdminDate";

import "../components/admin-workflows.css";
import "./admin-pages.css";

type StatisticsTab = "participation" | "outings" | "moderation" | "quests" | "community";

const OUTING_COLUMNS: DataTableColumn<OutingActivityRow>[] = [
  { key: "title", header: "Outing", width: "24%", minWidth: 190, render: (row) => row.outingTitle },
  { key: "host", header: "Host", width: "15%", minWidth: 130, render: (row) => row.hostName },
  { key: "interest", header: "Interest", width: "13%", minWidth: 110, render: (row) => row.interestName },
  { key: "venue", header: "Venue", width: "16%", minWidth: 140, render: (row) => row.venueName },
  { key: "state", header: "State", width: "9%", nowrap: true, render: (row) => row.status },
  { key: "start", header: "Starts", width: "10%", nowrap: true, render: (row) => formatAdminDate(row.outingDate) },
  {
    key: "participants",
    header: "Accepted",
    width: "8%",
    nowrap: true,
    render: (row) => `${row.acceptedParticipants}/${row.capacity}`,
  },
  {
    key: "attended",
    header: "Attended",
    width: "8%",
    nowrap: true,
    render: (row) => row.confirmedAttendances,
  },
];

const DECISION_COLUMNS: DataTableColumn<ModerationDecisionRecord>[] = [
  { key: "report", header: "Report", width: "7%", nowrap: true, render: (row) => `#${row.id}` },
  { key: "target", header: "Target", width: "10%", minWidth: 110, render: (row) => `${row.targetType} #${row.targetId}` },
  { key: "reporter", header: "Reporter ID", width: "11%", minWidth: 120, render: (row) => row.submittedByStudentId },
  { key: "submitted", header: "Submitted", width: "10%", nowrap: true, render: (row) => formatAdminDate(row.submittedAt) },
  { key: "severity", header: "Severity", width: "8%", nowrap: true, render: (row) => row.severity },
  { key: "reason", header: "Report reason", width: "15%", minWidth: 150, render: (row) => row.reason },
  { key: "decision", header: "Decision", width: "9%", nowrap: true, render: (row) => row.decisionType },
  { key: "decisionReason", header: "Decision reason", width: "14%", minWidth: 140, render: (row) => row.decisionReason ?? "—" },
  { key: "reviewer", header: "Moderator ID", width: "10%", minWidth: 110, render: (row) => row.decidedByModeratorId ?? "—" },
  { key: "decided", header: "Decided", width: "9%", nowrap: true, render: (row) => formatAdminDate(row.decidedAt) },
];

const SANCTION_COLUMNS: DataTableColumn<ModerationSanctionRecord>[] = [
  { key: "id", header: "Sanction", width: "7%", nowrap: true, render: (row) => `#${row.id}` },
  { key: "report", header: "Linked report", width: "9%", nowrap: true, render: (row) => row.reportId ? `#${row.reportId}` : "Standalone" },
  { key: "recipient", header: "Recipient ID", width: "11%", minWidth: 120, render: (row) => row.receivedByUserId },
  { key: "issuer", header: "Issuer ID", width: "11%", minWidth: 120, render: (row) => row.issuedByUserId },
  { key: "type", header: "Type", width: "9%", nowrap: true, render: (row) => row.sanctionType },
  { key: "reason", header: "Reason", width: "17%", minWidth: 150, render: (row) => row.reason },
  { key: "issued", header: "Issued", width: "9%", nowrap: true, render: (row) => formatAdminDate(row.issuedAt) },
  { key: "expires", header: "Expires", width: "9%", nowrap: true, render: (row) => formatAdminDate(row.expiresAt) },
  { key: "revoked", header: "Revoked", width: "9%", nowrap: true, render: (row) => formatAdminDate(row.revokedAt) },
  { key: "revoker", header: "Revoked by ID", width: "9%", minWidth: 110, render: (row) => row.revokedByUserId ?? "—" },
];

const STATISTICS = [
  { label: "Email-confirmed students", icon: "users", key: "verifiedStudents" },
  { label: "Average outing rating", icon: "star", key: "averageOutingRating" },
  { label: "Unresolved reports", icon: "flag", key: "unresolvedReports" },
  { label: "Completed outings", icon: "check", key: "completedOutings" },
  { label: "Email-confirmed organizers", icon: "users", key: "verifiedOrganizers" },
  { label: "Published announcements (current)", icon: "flag", key: "publishedAnnouncements" },
  { label: "Reviews written", icon: "star", key: "reviewsWritten" },
  { label: "Quest completions", icon: "check", key: "questCompletions" },
  { label: "Unique badges awarded", icon: "check", key: "badgesAwarded" },
] as const;

const QUEST_COLUMNS: DataTableColumn<QuestReportRow>[] = [
  { key: "name", header: "Quest", width: "26%", minWidth: 180, render: (row) => row.name },
  { key: "type", header: "Action", width: "17%", minWidth: 120, render: (row) => row.type.replaceAll("_", " ") },
  { key: "state", header: "State", width: "11%", nowrap: true, render: (row) => row.state },
  { key: "badge", header: "Badge", width: "16%", minWidth: 120, render: (row) => row.badge ?? "—" },
  { key: "completions", header: "Completions", width: "12%", nowrap: true, render: (row) => row.completions },
  { key: "points", header: "Total points awarded", width: "18%", minWidth: 130, render: (row) => row.pointsAwarded },
];

const REVIEW_COLUMNS: DataTableColumn<ReviewReportRow>[] = [
  { key: "outing", header: "Outing", width: "40%", minWidth: 200, render: (row) => row.outing },
  { key: "reviews", header: "Reviews", width: "16%", nowrap: true, render: (row) => row.reviewCount },
  { key: "rating", header: "Average rating", width: "20%", nowrap: true, render: (row) => row.averageRating?.toFixed(2) ?? "—" },
  { key: "memories", header: "Memories", width: "16%", nowrap: true, render: (row) => row.memoryCount },
];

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
  const [questSort, setQuestSort] = useState<"completions" | "points" | "name">("completions");
  const [reviewSort, setReviewSort] = useState<"count" | "rating" | "name">("count");
  const [questRows, setQuestRows] = useState<QuestReportRow[]>([]);
  const [reviewRows, setReviewRows] = useState<ReviewReportRow[]>([]);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportRefresh, setReportRefresh] = useState(0);

  const [participation, setParticipation] =
    useState<ParticipationReportPage | null>(null);
  const [participationPage, setParticipationPage] = useState(1);
  const [participationJoin, setParticipationJoin] = useState<
    "pending" | "accepted" | "rejected" | "all"
  >("all");
  const [participationAttendance, setParticipationAttendanceFilter] = useState<
    "not_recorded" | "attended" | "no_show" | "all"
  >("all");
  const [participationLoading, setParticipationLoading] = useState(false);
  const [participationError, setParticipationError] = useState<string | null>(null);
  const [participationRefresh, setParticipationRefresh] = useState(0);

  const [outingActivity, setOutingActivity] =
    useState<OutingActivityPage | null>(null);
  const [outingPage, setOutingPage] = useState(1);
  const [outingStatus, setOutingStatus] = useState<
    "open" | "cancelled" | "completed" | "all"
  >("all");
  const [outingLoading, setOutingLoading] = useState(false);
  const [outingError, setOutingError] = useState<string | null>(null);
  const [outingRefresh, setOutingRefresh] = useState(0);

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

  useEffect(() => {
    if (tab !== "quests" && tab !== "community") return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setReportLoading(true);
      setReportError(null);
      void (tab === "quests"
        ? getQuestPerformanceReport(questSort)
        : getReviewActivityReport(reviewSort)
      ).then(
        (rows) => {
          if (!active) return;
          if (tab === "quests") setQuestRows(rows as QuestReportRow[]);
          else setReviewRows(rows as ReviewReportRow[]);
        },
        (cause: unknown) => { if (active) setReportError(getApiError(cause).message); }
      ).finally(() => { if (active) setReportLoading(false); });
    });
    return () => { active = false; };
  }, [tab, questSort, reviewSort, reportRefresh]);

  useEffect(() => {
    if (tab !== "participation") return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setParticipationLoading(true);
      setParticipationError(null);
      void getParticipationReport({
        page: participationPage,
        joinStatus: participationJoin,
        attendanceStatus: participationAttendance,
      })
        .then((result) => {
          if (active) setParticipation(result);
        })
        .catch((caught: unknown) => {
          if (active) {
            setParticipation(null);
            setParticipationError(getApiError(caught).message);
          }
        })
        .finally(() => {
          if (active) setParticipationLoading(false);
        });
    });
    return () => { active = false; };
  }, [
    tab,
    participationPage,
    participationJoin,
    participationAttendance,
    participationRefresh,
  ]);

  useEffect(() => {
    if (tab !== "outings") return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setOutingLoading(true);
      setOutingError(null);
      void getOutingActivityReport({ page: outingPage, status: outingStatus })
        .then((result) => {
          if (active) setOutingActivity(result);
        })
        .catch((caught: unknown) => {
          if (active) {
            setOutingActivity(null);
            setOutingError(getApiError(caught).message);
          }
        })
        .finally(() => {
          if (active) setOutingLoading(false);
        });
    });
    return () => { active = false; };
  }, [tab, outingPage, outingStatus, outingRefresh]);

  const participationColumns: DataTableColumn<ParticipationReportRow>[] = [
    { key: "outing", header: "Outing", width: "22%", minWidth: 170, render: (row) => row.outingTitle },
    {
      key: "date",
      header: "Outing date",
      width: "13%",
      nowrap: true,
      render: (row) => formatAdminDate(row.outingStartAt),
    },
    { key: "student", header: "Student", width: "16%", minWidth: 130, render: (row) => row.studentName },
    { key: "join", header: "Join status", width: "11%", nowrap: true, render: (row) => row.joinStatus },
    {
      key: "requested",
      header: "Requested",
      width: "13%",
      nowrap: true,
      render: (row) => formatAdminDate(row.requestedAt),
    },
    {
      key: "attendance",
      header: "Attendance",
      width: "12%",
      nowrap: true,
      render: (row) => (
        <StatusBadge
          tone={
            row.attendanceStatus === "attended"
              ? "success"
              : row.attendanceStatus === "no_show"
                ? "danger"
                : "neutral"
          }
        >
          {row.attendanceStatus === "no_show"
            ? "No-show"
            : row.attendanceStatus === "attended"
              ? "Attended"
              : "Not recorded"}
        </StatusBadge>
      ),
    },
  ];

  const statValue = (key: (typeof STATISTICS)[number]["key"]) => {
    if (statisticsLoading || !statistics) return "—";
    if (key === "averageOutingRating") {
      return statistics.averageOutingRating === null
        ? "No reviews yet"
        : statistics.averageOutingRating.toFixed(2);
    }
    return statistics[key] ?? "—";
  };

  const value = (next: number | undefined) =>
    isLoading || next === undefined ? "—" : next;

  return (
    <section className="admin-page stats-page">
      <AdminPageHeader
        title={
          <>
            Reports &amp; <em>statistics</em>
          </>
        }
        description={
          <p>
            Live platform statistics with participation, attendance and outing
            activity reports, plus moderation, quest and community detail.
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

      <section className="stats-section">
        <div className="stats-section__head">
          <div>
            <span className="stats-section__eyebrow">Live overview</span>
            <h2 className="stats-section__title">Platform snapshot</h2>
          </div>
        </div>

        <div
          className="stats-grid"
          aria-label="Live platform and moderation statistics"
        >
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
      </section>

      <section className="stats-section">
        <div className="stats-section__head">
          <div>
            <span className="stats-section__eyebrow">Managerial</span>
            <h2 className="stats-section__title">Platform performance</h2>
          </div>
        </div>
        <div className="stats-grid" aria-label="Managerial statistics">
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
                {statisticsError
                    ? "Unavailable"
                    : statisticsLoading
                      ? "Loading"
                      : "Live database"}
              </StatusBadge>
            </div>
          </div>
        ))}
        </div>
      </section>

      <section className="stats-section">
        <div className="stats-section__head">
          <div>
            <span className="stats-section__eyebrow">Breakdown</span>
            <h2 className="stats-section__title">Detailed reports</h2>
          </div>
        </div>

      <AdminTabs
        tabs={[
          { id: "participation", label: "Participation & attendance" },
          { id: "outings", label: "Outing activity" },
           { id: "moderation", label: "Moderation records" },
           { id: "quests", label: "Quest performance" },
           { id: "community", label: "Review & Memory activity" },
        ]}
        active={tab}
        onChange={(next) => setTab(next as StatisticsTab)}
        label="Detailed reports"
      />

      {tab === "participation" && (
        <div className="stats-panel">
          <div className="admin-toolbar">
            <label className="admin-field">
              <span>Join status</span>
              <select
                value={participationJoin}
                onChange={(event) => {
                  setParticipationJoin(
                    event.target.value as typeof participationJoin
                  );
                  setParticipationPage(1);
                }}
              >
                <option value="all">All</option>
                <option value="pending">Pending</option>
                <option value="accepted">Accepted</option>
                <option value="rejected">Rejected</option>
              </select>
            </label>
            <label className="admin-field">
              <span>Attendance</span>
              <select
                value={participationAttendance}
                onChange={(event) => {
                  setParticipationAttendanceFilter(
                    event.target.value as typeof participationAttendance
                  );
                  setParticipationPage(1);
                }}
              >
                <option value="all">All</option>
                <option value="not_recorded">Not recorded</option>
                <option value="attended">Attended</option>
                <option value="no_show">No-show</option>
              </select>
            </label>
          </div>
          {participationError && (
            <Notice tone="error" title="Participation report unavailable">
              {participationError}{" "}
              <button
                type="button"
                className="admin-link-button"
                onClick={() => setParticipationRefresh((value) => value + 1)}
              >
                Try again
              </button>
            </Notice>
          )}
          <DataTable
            columns={participationColumns}
            rows={participation?.participations ?? []}
            getRowKey={(row) => `${row.outingId}:${row.studentId}`}
            isLoading={participationLoading}
            caption="Participation and attendance report"
            emptyTitle={
              participationError
                ? "Participation data is unavailable"
                : "No participations on this page"
            }
            emptyMessage={
              participationError
                ? "Retry the report or adjust the filters."
                : "Try a different join status or attendance filter."
            }
            minWidth={900}
          />
          {participation && (
            <div className="admin-table-footer">
              <span className="admin-table-meta">
                Page {participation.page} · {participation.total} participations
              </span>
              <div className="admin-table__actions">
                <button
                  type="button"
                  className="admin-button admin-button--small"
                  disabled={participationLoading || participation.page <= 1}
                  onClick={() =>
                    setParticipationPage((value) => Math.max(1, value - 1))
                  }
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="admin-button admin-button--small"
                  disabled={participationLoading || !participation.hasMore}
                  onClick={() => setParticipationPage((value) => value + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "outings" && (
        <div className="stats-panel">
          <div className="admin-toolbar">
            <label className="admin-field">
              <span>Outing state</span>
              <select
                value={outingStatus}
                onChange={(event) => {
                  setOutingStatus(event.target.value as typeof outingStatus);
                  setOutingPage(1);
                }}
              >
                <option value="all">All states</option>
                <option value="open">Open</option>
                <option value="cancelled">Cancelled</option>
                <option value="completed">Completed</option>
              </select>
            </label>
          </div>
          {outingError && (
            <Notice tone="error" title="Outing activity report unavailable">
              {outingError}{" "}
              <button
                type="button"
                className="admin-link-button"
                onClick={() => setOutingRefresh((value) => value + 1)}
              >
                Try again
              </button>
            </Notice>
          )}
          <DataTable
            columns={OUTING_COLUMNS}
            rows={outingActivity?.outings ?? []}
            getRowKey={(row) => row.outingId}
            isLoading={outingLoading}
            caption="Outing activity report"
            emptyTitle={
              outingError ? "Outing activity data is unavailable" : "No outings on this page"
            }
            emptyMessage={
              outingError
                ? "Retry the report or adjust the filters."
                : "Try a different outing state."
            }
            minWidth={900}
          />
          {outingActivity && (
            <div className="admin-table-footer">
              <span className="admin-table-meta">
                Page {outingActivity.page} · {outingActivity.total} outings
              </span>
              <div className="admin-table__actions">
                <button
                  type="button"
                  className="admin-button admin-button--small"
                  disabled={outingLoading || outingActivity.page <= 1}
                  onClick={() => setOutingPage((value) => Math.max(1, value - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="admin-button admin-button--small"
                  disabled={outingLoading || !outingActivity.hasMore}
                  onClick={() => setOutingPage((value) => value + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "moderation" && (
        <div className="stats-panel">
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
          {archiveError && (
            <Notice tone="error" title="Moderation archive is unavailable">
              {archiveError}{" "}
              <button type="button" className="admin-link-button" onClick={() => setArchiveRefresh((key) => key + 1)}>
                Try again
              </button>
            </Notice>
          )}
          <div className="stats-table-block">
            <h3 className="stats-table-title">
              Report decisions ({archive?.decisionTotal ?? "—"})
            </h3>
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
          </div>
          <div className="stats-table-block">
            <h3 className="stats-table-title">
              Account sanctions ({archive?.sanctionTotal ?? "—"})
            </h3>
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
          </div>
          {!archiveError && archive && (
            <div className="admin-table-footer stats-pagination" aria-label="Moderation archive pages">
              <span className="admin-table-meta">
                Page {archive.page} · {archive.pageSize} per table
              </span>
              <div className="admin-table__actions">
                <button
                  type="button"
                  className="admin-button admin-button--small"
                  disabled={page <= 1 || archiveLoading}
                  onClick={() => setPage((current) => current - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="admin-button admin-button--small"
                  disabled={
                    archiveLoading ||
                    page * archive.pageSize >=
                      Math.max(archive.decisionTotal, archive.sanctionTotal)
                  }
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {(tab === "quests" || tab === "community") && (
        <div className="stats-panel">
          <div className="admin-toolbar">
            <label className="admin-field">
              <span>Sort report</span>
              {tab === "quests" ? (
                <select value={questSort} onChange={(event) =>
                  setQuestSort(event.target.value as typeof questSort)}>
                  <option value="completions">Most completions</option>
                  <option value="points">Most points awarded</option>
                  <option value="name">Quest name</option>
                </select>
              ) : (
                <select value={reviewSort} onChange={(event) =>
                  setReviewSort(event.target.value as typeof reviewSort)}>
                  <option value="count">Most reviews</option>
                  <option value="rating">Highest rating</option>
                  <option value="name">Outing name</option>
                </select>
              )}
            </label>
          </div>
          {reportError && (
            <Notice tone="error" title="Detailed report unavailable">
              {reportError}{" "}
              <button type="button" className="admin-link-button"
                onClick={() => setReportRefresh((value) => value + 1)}>Try again</button>
            </Notice>
          )}
          {tab === "quests" ? (
            <DataTable columns={QUEST_COLUMNS} rows={reportError ? [] : questRows}
              getRowKey={(row) => row.id} caption="Quest results grouped by quest"
              isLoading={reportLoading} emptyTitle="No quest results yet"
              emptyMessage="Create a quest to populate this report." minWidth={780} />
          ) : (
            <DataTable columns={REVIEW_COLUMNS} rows={reportError ? [] : reviewRows}
              getRowKey={(row) => row.outingId} caption="Community feedback grouped by outing"
              isLoading={reportLoading} emptyTitle="No outing reviews yet"
              emptyMessage="Reviewed outings appear here after students submit feedback." minWidth={740} />
          )}
        </div>
      )}
      </section>
    </section>
  );
}

export default StatisticsPage;
