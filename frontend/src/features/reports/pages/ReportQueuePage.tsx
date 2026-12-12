import { useEffect, useState } from "react";

import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import {
  decideReport, listReports, removeReportedAnnouncement,
  type Report, type ReportPage, type ReportStatus,
} from "../api/reports.api";
import "../reports.css";

const targetNames = { user: "Account", outing: "Outing", announcement: "Announcement" };

/** Admins can inspect the audit queue; only approved moderators may decide/remove. */
export default function ReportQueuePage() {
  const { user } = useAuth();
  const canDecide = user?.role === "moderator" && user.moderatorApprovalStatus === "approved" && user.emailVerified;
  const canRead = canDecide || (user?.role === "administrator" && user.emailVerified);
  const [status, setStatus] = useState<ReportStatus>("pending");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<ReportPage | null>(null);
  const [selected, setSelected] = useState<Report | null>(null);
  const [decision, setDecision] = useState<"dismissed" | "resolved">("resolved");
  const [reason, setReason] = useState("");
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setLoading(true);
      setError(null);
      void listReports(status, page).then((result) => {
        if (active) setData(result);
      }).catch((caught: unknown) => {
        if (active) { setData(null); setError(getApiError(caught).message); }
      }).finally(() => {
        if (active) setLoading(false);
      });
    });
    return () => { active = false; };
  }, [canRead, status, page, revision]);

  if (!canRead) return <p>You do not have access to the report queue.</p>;

  function select(report: Report) {
    setSelected(report);
    setReason("");
    setDecision("resolved");
    setConfirmRemoval(false);
    setError(null);
    setNotice(null);
  }

  async function recordDecision() {
    if (!selected || busy) return;
    if (reason.trim().length > 1000) { setError("Decision reason must be at most 1000 characters."); return; }
    setBusy(true);
    setError(null);
    try {
      const updated = await decideReport(selected.id, decision, reason.trim());
      setSelected(updated);
      setNotice(`Report #${updated.id} ${updated.decisionType}. A decision does not remove content or sanction an account.`);
      setRevision((value) => value + 1);
    } catch (caught) {
      setError(getApiError(caught).message);
      setRevision((value) => value + 1); // Another moderator may have decided it first.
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
      setNotice(`Announcement #${selected.targetId} removed from student views. Its report remains in history.`);
      setConfirmRemoval(false);
      setRevision((value) => value + 1);
    } catch (caught) {
      setError(getApiError(caught).message);
      setConfirmRemoval(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="report-queue">
      <h2>Report queue</h2>
      <p>Target and reporter IDs are shown for audit. This API does not provide target names or content previews.</p>
      {!canDecide && <p>Administrator view is read-only; decisions and removal require an approved moderator.</p>}
      <label>
        Status
        <select value={status} onChange={(event) => { setStatus(event.target.value as ReportStatus); setPage(1); setSelected(null); setNotice(null); }}>
          <option value="pending">Pending</option>
          <option value="decided">Decided</option>
          <option value="all">All</option>
        </select>
      </label>
      <button type="button" onClick={() => setRevision((value) => value + 1)} disabled={loading}>Refresh</button>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {loading && <p role="status">Loading reports…</p>}
      {!loading && data && (
        <>
          <p>{data.total} reports · page {data.page}</p>
          {data.reports.length === 0 ? <p>No reports on this page.</p> : (
            <div className="report-queue__list">
              {data.reports.map((report) => (
                <button key={report.id} type="button" onClick={() => select(report)} aria-pressed={selected?.id === report.id}>
                  #{report.id} · {targetNames[report.targetType]} #{report.targetId} · {report.severity} · {report.decisionType ?? "pending"}
                </button>
              ))}
            </div>
          )}
          <div className="report-queue__pagination">
            <button type="button" disabled={loading || page === 1} onClick={() => { setPage((value) => value - 1); setSelected(null); }}>Previous</button>
            <button type="button" disabled={loading || !data.hasMore} onClick={() => { setPage((value) => value + 1); setSelected(null); }}>Next</button>
          </div>
        </>
      )}
      {selected && (
        <section className="report-panel" aria-label={`Report ${selected.id} details`}>
          <h3>Report #{selected.id}</h3>
          <p>Reported {targetNames[selected.targetType].toLowerCase()} #{selected.targetId} · submitted by student #{selected.submittedByStudentId}</p>
          <p>Severity: {selected.severity} · submitted: {new Date(selected.submittedAt).toLocaleString()}</p>
          <p className="report-panel__reason">{selected.reason}</p>
          <p>Decision: {selected.decisionType ?? "Pending"}
            {selected.decidedAt && ` · ${new Date(selected.decidedAt).toLocaleString()} by moderator #${selected.decidedByModeratorId}`}
          </p>
          {selected.decisionReason && <p>Decision reason: {selected.decisionReason}</p>}
          {canDecide && !selected.decisionType && (
            <div className="report-queue__actions">
              <label>Decision
                <select value={decision} onChange={(event) => setDecision(event.target.value as "dismissed" | "resolved")} disabled={busy}>
                  <option value="resolved">Resolve</option>
                  <option value="dismissed">Dismiss</option>
                </select>
              </label>
              <label>Decision reason (optional)
                <textarea value={reason} maxLength={1000} onChange={(event) => setReason(event.target.value)} disabled={busy} rows={3} />
              </label>
              <button type="button" disabled={busy} onClick={() => void recordDecision()}>Record decision</button>
            </div>
          )}
          {canDecide && selected.targetType === "announcement" && selected.decisionType === "resolved" && !removedIds.includes(selected.id) && (
            <div className="report-queue__actions">
              <p>Removing an announcement is a separate, irreversible moderation action. It hides the post from student views but keeps its history.</p>
              {confirmRemoval ? (
                <>
                  <button type="button" disabled={busy} onClick={() => void removeAnnouncement()}>Confirm removal</button>
                  <button type="button" disabled={busy} onClick={() => setConfirmRemoval(false)}>Cancel</button>
                </>
              ) : (
                <button type="button" disabled={busy} onClick={() => setConfirmRemoval(true)}>Remove reported announcement</button>
              )}
            </div>
          )}
        </section>
      )}
    </section>
  );
}
