import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";

import { useAuth } from "../../auth/hooks/useAuth";
import { DetailLoadingSkeleton, Skeleton } from "../../../shared/components/Skeleton";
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
import Notice from "../../admin/components/Notice";
import { StatusBadge } from "../../admin/components/StatusBadge";
import {
  Avatar,
  EmailCell,
  SeverityBadge,
} from "../../admin/components/WorkspaceUI";
import "../reports.css";

const targetNames = {
  user: "Account",
  outing: "Outing",
  announcement: "Announcement",
};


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

function decisionMeta(report: Pick<Report, "decisionType" | "status">) {
  if (report.decisionType === "resolved") {
    return { label: "Resolved", tone: "success" as const };
  }
  if (report.decisionType === "dismissed") {
    return { label: "Dismissed", tone: "neutral" as const };
  }
  return { label: "Pending review", tone: "warning" as const };
}

/** Verified administrators and approved moderators share the moderation queue. */
export default function ReportQueuePage() {
  const { user } = useAuth();
  const location = useLocation();
  const isApprovedModerator =
    user?.role === "moderator" && user.moderatorApprovalStatus === "approved";
  const isAdministrator = user?.role === "administrator";
  const canDecide = Boolean(
    user?.emailVerified && (isAdministrator || isApprovedModerator)
  );
  const canRead = canDecide;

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

  if (!canRead) {
    return (
      <section className="report-queue">
        <Notice tone="warning" title="Report queue unavailable">
          You do not have access to the report queue.
        </Notice>
      </section>
    );
  }

  function updateFilter<K extends keyof ReportFilters>(
    key: K,
    value: ReportFilters[K]
  ) {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
    setSelected(null);
  }

  function changeStatus(next: ReportStatus) {
    setStatus(next);
    setPage(1);
    setSelected(null);
    setNotice(null);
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

  function toggleReport(report: Report) {
    if (selected?.id === report.id) {
      setSelected(null);
      setDetailLoading(false);
      setReason("");
      setDecision("resolved");
      setConfirmRemoval(false);
      setError(null);
      setNotice(null);
      return;
    }
    void select(report);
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
      setSelected((current) =>
        current
          ? { ...current, target: { ...current.target, removed: true } }
          : current
      );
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

  const previewPrefix = location.pathname.startsWith("/preview") ? "/preview" : "";
  const sanctionsPath = isAdministrator
    ? `${previewPrefix}/admin/accounts`
    : `${previewPrefix}/moderator/sanctions`;
  const sanctionSearch = selected
    ? selected.target.type === "user"
      ? selected.target.user?.email ?? selected.target.title
      : selected.target.type === "outing"
        ? selected.target.host?.fullName ?? selected.target.title
        : selected.target.organizer?.email ??
          selected.target.organizer?.fullName ??
          selected.target.title
    : "";
  const selectedDecision = selected ? decisionMeta(selected) : null;
  const hasFilters =
    filters.targetType !== "all" ||
    filters.severity !== "all" ||
    Boolean(filters.from) ||
    Boolean(filters.to) ||
    Boolean(filters.search?.trim());

  return (
    <section className="report-queue">
      {error && (
        <Notice tone="error" title="Something went wrong">
          {error}{" "}
          <button
            type="button"
            className="admin-link-button"
            onClick={() => setRevision((value) => value + 1)}
          >
            Try again
          </button>
        </Notice>
      )}
      {notice && (
        <Notice tone="success" title="Queue updated">
          {notice}
        </Notice>
      )}

      <div className="report-queue__filters">
        <div className="report-queue__filter-head">
          <div className="report-status-tabs" role="tablist" aria-label="Report status">
            {(
              [
                ["pending", "Pending"],
                ["decided", "Decided"],
                ["all", "All"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={status === value}
                className={`report-status-tab ${
                  status === value ? "report-status-tab--active" : ""
                }`}
                onClick={() => changeStatus(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="report-queue__filter-actions">
            {hasFilters && (
              <button
                type="button"
                className="admin-link-button"
                onClick={() => {
                  setFilters(EMPTY_FILTERS);
                  setPage(1);
                  setSelected(null);
                }}
              >
                Clear filters
              </button>
            )}
            <button
              type="button"
              className="admin-button admin-button--small report-queue__refresh"
              onClick={() => setRevision((value) => value + 1)}
              disabled={loading}
              title="Refresh queue"
            >
              {loading ? "Refreshing…" : "Refresh"}
            </button>
          </div>
        </div>

        <div className="report-queue__filter-grid">
          <label className="admin-field">
            <span>Search</span>
            <input
              type="search"
              value={filters.search ?? ""}
              maxLength={150}
              placeholder="Reporter or target"
              onChange={(event) => updateFilter("search", event.target.value)}
            />
          </label>
          <label className="admin-field">
            <span>Target</span>
            <select
              value={filters.targetType}
              onChange={(event) =>
                updateFilter(
                  "targetType",
                  event.target.value as ReportFilters["targetType"]
                )
              }
            >
              <option value="all">All targets</option>
              <option value="user">Accounts</option>
              <option value="outing">Outings</option>
              <option value="announcement">Announcements</option>
            </select>
          </label>
          <label className="admin-field">
            <span>Severity</span>
            <select
              value={filters.severity}
              onChange={(event) =>
                updateFilter(
                  "severity",
                  event.target.value as ReportFilters["severity"]
                )
              }
            >
              <option value="all">All severities</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </label>
          <label className="admin-field">
            <span>From</span>
            <input
              type="date"
              value={filters.from ?? ""}
              onChange={(event) => updateFilter("from", event.target.value)}
            />
          </label>
          <label className="admin-field">
            <span>To</span>
            <input
              type="date"
              value={filters.to ?? ""}
              onChange={(event) => updateFilter("to", event.target.value)}
            />
          </label>
        </div>
      </div>

      <div
        className={`report-queue__workspace ${
          selected && !detailLoading ? "report-queue__workspace--detail" : ""
        }`}
      >
        <div className="report-queue__results">
          {loading && (
            <div className="report-queue__skeleton" role="status" aria-label="Loading reports">
              <div className="report-queue__skeleton-chips" aria-hidden="true">
                <Skeleton width={84} height={28} radius={999} />
                <Skeleton width={74} height={28} radius={999} />
                <Skeleton width={92} height={28} radius={999} />
              </div>
              <div className="report-queue__skeleton-list" aria-hidden="true">
                {[0, 1, 2, 3].map((index) => (
                  <div className="report-card report-card--skeleton" key={index}>
                    <span className="report-card__top">
                      <Skeleton width={34} height={12} radius={999} />
                      <span className="report-card__badges">
                        <Skeleton width={56} height={20} radius={999} />
                        <Skeleton width={88} height={20} radius={999} />
                      </span>
                    </span>
                    <Skeleton width="72%" height={17} radius={8} />
                    <span className="report-card__meta">
                      <Skeleton width={26} height={26} radius={999} />
                      <Skeleton width={104} height={10} radius={999} />
                      <Skeleton width={82} height={10} radius={999} />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!loading && data && (
            <>
              <div className="report-queue__summary">
                <span className="report-chip">
                  <strong>{data.total}</strong>{" "}
                  {data.total === 1 ? "report" : "reports"}
                </span>
                <span className="report-chip report-chip--lavender">
                  {data.reports.length} shown
                </span>
              </div>

              {data.reports.length === 0 ? (
                <div className="report-queue__empty">
                  <h3>No reports on this page</h3>
                  <p>
                    {hasFilters || status !== "all"
                      ? "Try a different status, filter or search term."
                      : "New reports submitted by students will appear here."}
                  </p>
                </div>
              ) : (
                <div className="report-queue__list">
                  {data.reports.map((report) => {
                    const meta = decisionMeta(report);
                    const isSelected = selected?.id === report.id;
                    return (
                      <button
                        key={report.id}
                        type="button"
                        className={`report-card ${
                          isSelected ? "report-card--selected" : ""
                        }`}
                        onClick={() => toggleReport(report)}
                        aria-pressed={isSelected}
                      >
                        <span className="report-card__top">
                          <span className="report-card__id">#{report.id}</span>
                          <span className="report-card__badges">
                            <SeverityBadge severity={report.severity} />
                            <StatusBadge tone={meta.tone}>
                              {meta.label}
                            </StatusBadge>
                          </span>
                        </span>
                        <span className="report-card__title">
                          {targetNames[report.targetType]}:{" "}
                          {report.target?.label ?? `#${report.targetId}`}
                        </span>
                        <span className="report-card__meta">
                          <Avatar
                            name={
                              report.reporter?.fullName ??
                              `Student #${report.submittedByStudentId}`
                            }
                            size="sm"
                          />
                          <span className="report-card__reporter">
                            {report.reporter?.fullName ??
                              `Student #${report.submittedByStudentId}`}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDate(report.submittedAt)}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="report-queue__pagination">
                <button
                  type="button"
                  className="admin-button admin-button--small"
                  disabled={loading || page === 1}
                  onClick={() => {
                    setPage((value) => value - 1);
                    setSelected(null);
                  }}
                >
                  Previous
                </button>
                <span className="report-queue__page-label">
                  Page {data.page}
                </span>
                <button
                  type="button"
                  className="admin-button admin-button--small"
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
        </div>

        {detailLoading && (
          <DetailLoadingSkeleton
            label="Loading report details"
            className="report-detail report-detail--skeleton"
          />
        )}

        {selected && !detailLoading && (
          <section
            className="report-detail"
            aria-label={`Report ${selected.id} details`}
          >
            <header className="report-detail__hero">
              <span className="report-detail__hero-avatar" aria-hidden="true">
                <Avatar
                  name={selected.target.title}
                  size="lg"
                  rounded
                />
              </span>
              <div className="report-detail__hero-copy">
                <span className="report-detail__eyebrow">
                  {targetNames[selected.target.type]} report · #{selected.id}
                </span>
                <h3>{selected.target.title}</h3>
              </div>
              <div className="admin-badge-row report-detail__hero-badges">
                <SeverityBadge severity={selected.severity} />
                {selectedDecision && (
                  <StatusBadge tone={selectedDecision.tone}>
                    {selectedDecision.label}
                  </StatusBadge>
                )}
              </div>
            </header>

            <div className="report-detail__section">
              <span className="report-detail__section-title">Report reason</span>
              <p className="report-detail__reason">{selected.reason}</p>
            </div>

            <div className="report-detail__section">
              <span className="report-detail__section-title">Reporter</span>
              <dl className="report-facts report-facts--compact">
                <div>
                  <dt>Student</dt>
                  <dd>{selected.reporter.fullName}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd><EmailCell email={selected.reporter.email} /></dd>
                </div>
                <div>
                  <dt>Submitted</dt>
                  <dd>{formatDate(selected.submittedAt)}</dd>
                </div>
              </dl>
            </div>

            <div className="report-detail__section">
              <span className="report-detail__section-title">Reported content</span>

              {selected.target.type === "outing" && (
                <dl className="report-facts">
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
                <dl className="report-facts">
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
                <dl className="report-facts">
                  <div>
                    <dt>Account</dt>
                    <dd>{selected.target.user?.fullName ?? "—"}</dd>
                  </div>
                  <div>
                    <dt>Email</dt>
                    <dd>{selected.target.user?.email ? <EmailCell email={selected.target.user.email} /> : "—"}</dd>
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
            </div>

            <div className="report-detail__section">
              <span className="report-detail__section-title">Decision</span>
              <p className="report-detail__decision-line">
                {selected.decisionType ?? "Pending"}
                {selected.decidedAt && (
                  <>
                    {" "}
                    · {formatDate(selected.decidedAt)} by{" "}
                    {selected.decidedBy?.fullName ??
                      `staff #${selected.decidedByModeratorId}`}
                  </>
                )}
              </p>
              {selected.decisionReason && (
                <p className="report-detail__reason report-detail__reason--muted">
                  {selected.decisionReason}
                </p>
              )}
              {selected.sanctions.length > 0 && (
                <ul className="report-detail__sanctions">
                  {selected.sanctions.map((sanction) => (
                    <li key={sanction.id}>
                      <StatusBadge tone="warning">{sanction.type}</StatusBadge>
                      <span>{sanction.reason}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {canDecide && sanctionSearch && (
              <p className="report-detail__sanction-link">
                <Link
                  to={`${sanctionsPath}?search=${encodeURIComponent(sanctionSearch)}`}
                >
                  {isAdministrator ? "Manage sanctions for " : "Sanction "}
                  {selected.target.type === "user"
                    ? "this account"
                    : selected.target.type === "outing"
                      ? "this outing's host"
                      : "this announcement's organizer"}{" "}
                  {isAdministrator
                    ? "in account management →"
                    : "in the sanctions directory →"}
                </Link>
              </p>
            )}

            {canDecide && !selected.decisionType && (
              <form
                className="report-detail__decision-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void recordDecision();
                }}
              >
                <span className="report-detail__section-title">Record a decision</span>
                <div className="report-detail__decision-fields">
                  <label className="admin-field">
                    <span>Decision</span>
                    <select
                      value={decision}
                      onChange={(event) =>
                        setDecision(
                          event.target.value as "dismissed" | "resolved"
                        )
                      }
                      disabled={busy}
                    >
                      <option value="resolved">Resolve</option>
                      <option value="dismissed">Dismiss</option>
                    </select>
                  </label>
                  <label className="admin-field report-detail__reason-field">
                    <span>Decision reason (optional)</span>
                    <textarea
                      value={reason}
                      maxLength={1000}
                      onChange={(event) => setReason(event.target.value)}
                      disabled={busy}
                      rows={3}
                      placeholder="Explain the reasoning for the audit trail…"
                    />
                  </label>
                </div>
                <div className="report-detail__actions">
                  <span className="admin-muted">
                    Deciding a report does not remove content or sanction an
                    account.
                  </span>
                  <button
                    type="submit"
                    className="admin-button admin-button--primary"
                    disabled={busy}
                  >
                    {busy ? "Recording…" : "Record decision"}
                  </button>
                </div>
              </form>
            )}

            {canDecide &&
              selected.target.type === "announcement" &&
              selected.decisionType === "resolved" &&
              !selected.target.removed &&
              !removedIds.includes(selected.id) && (
                <div className="report-detail__removal">
                  <p>
                    Removing an announcement is a separate, irreversible
                    moderation action. It hides the post from student views but
                    keeps its history.
                  </p>
                  <div className="report-detail__actions">
                    {confirmRemoval ? (
                      <>
                        <button
                          type="button"
                          className="admin-button admin-button--danger"
                          disabled={busy}
                          onClick={() => void removeAnnouncement()}
                        >
                          {busy ? "Removing…" : "Confirm removal"}
                        </button>
                        <button
                          type="button"
                          className="admin-button"
                          disabled={busy}
                          onClick={() => setConfirmRemoval(false)}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="admin-button admin-button--danger"
                        disabled={busy}
                        onClick={() => setConfirmRemoval(true)}
                      >
                        Remove reported announcement
                      </button>
                    )}
                  </div>
                </div>
              )}
          </section>
        )}
      </div>
    </section>
  );
}
