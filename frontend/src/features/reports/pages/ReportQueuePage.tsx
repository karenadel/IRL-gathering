import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";

import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import {
  decideReport,
  getReport,
  listReports,
  removeReportedAnnouncement,
  type Report,
  type ReportDetail,
  type ReportFilters,
  type ReportPage,
  type ReportStatus,
} from "../api/reports.api";
import "../reports.css";

const targetNames = { user: "Account", outing: "Outing", announcement: "Announcement" };

const EMPTY_FILTERS: ReportFilters = {
  targetType: "all",
  severity: "all",
  from: "",
  to: "",
  search: "",
};

function formatDate(value: string | null | undefined) {
  return value ? new Date(value).toLocaleString() : "—";
}

/** Admins can inspect the audit queue; only approved moderators may decide/remove. */
export default function ReportQueuePage() {
  const { user } = useAuth();
  const location = useLocation();
  const canDecide =
    user?.role === "moderator" &&
    user.moderatorApprovalStatus === "approved" &&
    user.emailVerified;
  const canRead =
    canDecide || (user?.role === "administrator" && user.emailVerified);

  const [status, setStatus] = useState<ReportStatus>("pending");
  const [filters, setFilters] = useState<ReportFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<ReportPage | null>(null);
  const [selected, setSelected] = useState<ReportDetail | null>(null);
  const [decision, setDecision] = useState<"dismissed" | "resolved">("resolved");
  const [reason, setReason] = useState("");
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      void listReports(status, page, filters)
        .then((result) => {
          if (active) setData(result);
        })
        .catch((caught: unknown) => {
          if (active) {
            setData(null);
            setError(getApiError(caught).message);
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });
    return () => {
      active = false;
    };
  }, [canRead, status, page, filters, revision]);

  if (!canRead) return <p>You do not have access to the report queue.</p>;

  function updateFilter<K extends keyof ReportFilters>(
    key: K,
    value: ReportFilters[K]
  ) {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
    setSelected(null);
  }

  async function select(report: Report) {
    setReason("");
    setDecision("resolved");
    setConfirmRemoval(false);
    setError(null);
    setNotice(null);
    setDetailLoading(true);
    try {
      setSelected(await getReport(report.id));
    } catch (caught) {
      setError(getApiError(caught).message);
    } finally {
      setDetailLoading(false);
    }
  }

  async function recordDecision() {
    if (!selected || busy) return;
    if (reason.trim().length > 1000) {
      setError("Decision reason must be at most 1000 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const updated = await decideReport(selected.id, decision, reason.trim());
      setSelected((current) =>
        current
          ? {
              ...current,
              decisionType: updated.decisionType,
              decisionReason: updated.decisionReason,
              decidedAt: updated.decidedAt,
              decidedByModeratorId: updated.decidedByModeratorId,
              status: updated.status,
            }
          : current
      );
      setNotice(
        `Report #${updated.id} ${updated.decisionType}. A decision does not remove content or sanction an account.`
      );
      setRevision((value) => value + 1);
    } catch (caught) {
      setError(getApiError(caught).message);
      setRevision((value) => value + 1);
    } finally {
      setBusy(false);
    }
  }

  async function removeAnnouncement() {
    if (!selected || busy || !confirmRemoval) return;
    setBusy(true);
    setError(null);
    try {
      await removeReportedAnnouncement(selected.id);
      setRemovedIds((ids) => [...ids, selected.id]);
      setNotice(
        `Announcement #${selected.target.id} removed from student views. Its report remains in history.`
      );
      setConfirmRemoval(false);
      setRevision((value) => value + 1);
    } catch (caught) {
      setError(getApiError(caught).message);
      setConfirmRemoval(false);
    } finally {
      setBusy(false);
    }
  }

  const sanctionsPath = `${
    location.pathname.startsWith("/preview") ? "/preview/moderator" : "/moderator"
  }/sanctions`;
  const sanctionSearch = selected
    ? selected.target.type === "user"
      ? selected.target.user?.email ?? selected.target.title
      : selected.target.type === "outing"
        ? selected.target.host?.fullName ?? selected.target.title
        : selected.target.organizer?.email ?? selected.target.organizer?.fullName ?? selected.target.title
    : "";

  return (
    <section className="report-queue">
      <h2>Report queue</h2>
      {!canDecide && (
        <p>
          Administrator view is read-only; decisions and removal require an
          approved moderator.
        </p>
      )}

      <div className="report-queue__filters">
        <label>
          Status
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as ReportStatus);
              setPage(1);
              setSelected(null);
              setNotice(null);
            }}
          >
            <option value="pending">Pending</option>
            <option value="decided">Decided</option>
            <option value="all">All</option>
          </select>
        </label>
        <label>
          Target
          <select
            value={filters.targetType}
            onChange={(event) =>
              updateFilter("targetType", event.target.value as ReportFilters["targetType"])
            }
          >
            <option value="all">All targets</option>
            <option value="user">Accounts</option>
            <option value="outing">Outings</option>
            <option value="announcement">Announcements</option>
          </select>
        </label>
        <label>
          Severity
          <select
            value={filters.severity}
            onChange={(event) =>
              updateFilter("severity", event.target.value as ReportFilters["severity"])
            }
          >
            <option value="all">All severities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </label>
        <label>
          From
          <input
            type="date"
            value={filters.from ?? ""}
            onChange={(event) => updateFilter("from", event.target.value)}
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={filters.to ?? ""}
            onChange={(event) => updateFilter("to", event.target.value)}
          />
        </label>
        <label>
          Search
          <input
            type="search"
            value={filters.search ?? ""}
            maxLength={150}
            placeholder="Reporter or target"
            onChange={(event) => updateFilter("search", event.target.value)}
          />
        </label>
        <button
          type="button"
          onClick={() => setRevision((value) => value + 1)}
          disabled={loading}
        >
          Refresh
        </button>
      </div>

      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {loading && <p role="status">Loading reports…</p>}
      {!loading && data && (
        <>
          <p>
            {data.total} reports · page {data.page}
          </p>
          {data.reports.length === 0 ? (
            <p>No reports on this page.</p>
          ) : (
            <div className="report-queue__list">
              {data.reports.map((report) => (
                <button
                  key={report.id}
                  type="button"
                  onClick={() => void select(report)}
                  aria-pressed={selected?.id === report.id}
                >
                  #{report.id} · {targetNames[report.targetType]}:{" "}
                  {report.target?.label ?? `#${report.targetId}`}
                  {" · "}
                  {report.severity}
                  {" · "}
                  {report.reporter?.fullName ?? `Student #${report.submittedByStudentId}`}
                  {" · "}
                  {report.decisionType ?? "pending"}
                </button>
              ))}
            </div>
          )}
          <div className="report-queue__pagination">
            <button
              type="button"
              disabled={loading || page === 1}
              onClick={() => {
                setPage((value) => value - 1);
                setSelected(null);
              }}
            >
              Previous
            </button>
            <button
              type="button"
              disabled={loading || !data.hasMore}
              onClick={() => {
                setPage((value) => value + 1);
                setSelected(null);
              }}
            >
              Next
            </button>
          </div>
        </>
      )}

      {detailLoading && <p role="status">Loading report details…</p>}

      {selected && !detailLoading && (
        <section className="report-panel" aria-label={`Report ${selected.id} details`}>
          <h3>Report #{selected.id}</h3>
          <p>
            {targetNames[selected.target.type]}{" "}
            <strong>{selected.target.title}</strong>
            {" · submitted by "}
            {selected.reporter.fullName} ({selected.reporter.email})
          </p>
          <p>
            Severity: {selected.severity} · submitted:{" "}
            {formatDate(selected.submittedAt)}
          </p>
          <p className="report-panel__reason">{selected.reason}</p>

          {selected.target.type === "outing" && (
            <dl className="report-panel__facts">
              <div>
                <dt>Host</dt>
                <dd>{selected.target.host?.fullName ?? "—"}</dd>
              </div>
              <div>
                <dt>Venue</dt>
                <dd>{selected.target.venue?.name ?? "—"}</dd>
              </div>
              <div>
                <dt>Interest</dt>
                <dd>{selected.target.interest?.name ?? "—"}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{selected.target.status ?? "—"}</dd>
              </div>
              <div>
                <dt>Starts</dt>
                <dd>{formatDate(selected.target.startAt)}</dd>
              </div>
              <div>
                <dt>Capacity</dt>
                <dd>{selected.target.capacity ?? "—"}</dd>
              </div>
            </dl>
          )}

          {selected.target.type === "announcement" && (
            <dl className="report-panel__facts">
              <div>
                <dt>Organization</dt>
                <dd>{selected.target.organization?.name ?? "—"}</dd>
              </div>
              <div>
                <dt>Organizer</dt>
                <dd>{selected.target.organizer?.fullName ?? "—"}</dd>
              </div>
              <div>
                <dt>Category</dt>
                <dd>{selected.target.category ?? "—"}</dd>
              </div>
              <div>
                <dt>Lifecycle</dt>
                <dd>{selected.target.lifecycleState ?? "—"}</dd>
              </div>
              <div>
                <dt>Removed</dt>
                <dd>{selected.target.removed ? "Yes" : "No"}</dd>
              </div>
            </dl>
          )}

          {selected.target.type === "user" && (
            <dl className="report-panel__facts">
              <div>
                <dt>Account</dt>
                <dd>{selected.target.user?.fullName ?? "—"}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{selected.target.user?.email ?? "—"}</dd>
              </div>
              <div>
                <dt>Role</dt>
                <dd>{selected.target.user?.role ?? "—"}</dd>
              </div>
              <div>
                <dt>State</dt>
                <dd>{selected.target.user?.accountState ?? "—"}</dd>
              </div>
            </dl>
          )}

          <p>
            Decision: {selected.decisionType ?? "Pending"}
            {selected.decidedAt &&
              ` · ${formatDate(selected.decidedAt)} by ${
                selected.decidedBy?.fullName ??
                `moderator #${selected.decidedByModeratorId}`
              }`}
          </p>
          {selected.decisionReason && (
            <p>Decision reason: {selected.decisionReason}</p>
          )}
          {selected.sanctions.length > 0 && (
            <ul>
              {selected.sanctions.map((sanction) => (
                <li key={sanction.id}>
                  {sanction.type}: {sanction.reason}
                </li>
              ))}
            </ul>
          )}

          {canDecide && sanctionSearch && (
            <p className="report-queue__actions">
              <Link
                to={`${sanctionsPath}?search=${encodeURIComponent(sanctionSearch)}`}
              >
                Sanction{" "}
                {selected.target.type === "user"
                  ? "this account"
                  : selected.target.type === "outing"
                    ? "this outing's host"
                    : "this announcement's organizer"}{" "}
                in the sanctions directory →
              </Link>
            </p>
          )}

          {canDecide && !selected.decisionType && (
            <div className="report-queue__actions">
              <label>
                Decision
                <select
                  value={decision}
                  onChange={(event) =>
                    setDecision(event.target.value as "dismissed" | "resolved")
                  }
                  disabled={busy}
                >
                  <option value="resolved">Resolve</option>
                  <option value="dismissed">Dismiss</option>
                </select>
              </label>
              <label>
                Decision reason (optional)
                <textarea
                  value={reason}
                  maxLength={1000}
                  onChange={(event) => setReason(event.target.value)}
                  disabled={busy}
                  rows={3}
                />
              </label>
              <button type="button" disabled={busy} onClick={() => void recordDecision()}>
                Record decision
              </button>
            </div>
          )}
          {canDecide &&
            selected.target.type === "announcement" &&
            selected.decisionType === "resolved" &&
            !removedIds.includes(selected.id) && (
              <div className="report-queue__actions">
                <p>
                  Removing an announcement is a separate, irreversible moderation
                  action. It hides the post from student views but keeps its history.
                </p>
                {confirmRemoval ? (
                  <>
                    <button type="button" disabled={busy} onClick={() => void removeAnnouncement()}>
                      Confirm removal
                    </button>
                    <button type="button" disabled={busy} onClick={() => setConfirmRemoval(false)}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <button type="button" disabled={busy} onClick={() => setConfirmRemoval(true)}>
                    Remove reported announcement
                  </button>
                )}
              </div>
            )}
        </section>
      )}
    </section>
  );
}
