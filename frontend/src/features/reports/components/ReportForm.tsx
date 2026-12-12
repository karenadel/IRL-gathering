import { useState, type FormEvent } from "react";

import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { submitReport, type ReportSeverity, type ReportTargetType } from "../api/reports.api";
import "../reports.css";

interface ReportFormProps {
  targetType: ReportTargetType;
  targetId: number;
  targetLabel: string;
}

/** Embed on a visible target's detail page, not on a free-form ID entry screen. */
export default function ReportForm(props: ReportFormProps) {
  return <TargetReportForm key={`${props.targetType}:${props.targetId}`} {...props} />;
}

function TargetReportForm({ targetType, targetId, targetLabel }: ReportFormProps) {
  const { user } = useAuth();
  const [severity, setSeverity] = useState<ReportSeverity>("medium");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user?.role !== "student" || !user.emailVerified) return null;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    const trimmed = reason.trim();
    if (!Number.isSafeInteger(targetId) || targetId <= 0) {
      setError("This report target is unavailable.");
      return;
    }
    if (trimmed.length < 10 || trimmed.length > 2000) {
      setError("Explain the report in 10–2000 characters.");
      return;
    }
    setBusy(true);
    try {
      const report = await submitReport({ targetType, targetId, severity, reason: trimmed });
      setSubmittedId(report.id);
      setReason("");
    } catch (caught) {
      setError(getApiError(caught).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="report-panel" aria-label={`Report ${targetLabel}`}>
      <h2>Report {targetLabel}</h2>
      <p>Reports are sent privately to the moderation team.</p>
      {submittedId ? (
        <p role="status">Report #{submittedId} submitted for review.</p>
      ) : (
        <form onSubmit={(event) => void onSubmit(event)}>
          <label>
            Severity
            <select value={severity} onChange={(event) => setSeverity(event.target.value as ReportSeverity)} disabled={busy}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </label>
          <label>
            Reason
            <textarea value={reason} onChange={(event) => setReason(event.target.value)} minLength={10} maxLength={2000} required rows={4} disabled={busy} />
          </label>
          {error && <p role="alert">{error}</p>}
          <button type="submit" disabled={busy}>{busy ? "Submitting…" : "Submit report"}</button>
        </form>
      )}
    </section>
  );
}
