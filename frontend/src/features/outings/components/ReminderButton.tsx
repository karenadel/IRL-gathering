import { useState } from "react";
import { Bell, BellRing } from "lucide-react";
import { saveOuting, setOutingReminder } from "../services/outingService";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import "../styles/outing-actions.css";

export default function ReminderButton({ outing, onChanged, disabled = false, onBusyChange }: { outing: { id: string; isSaved: boolean; reminderEnabled: boolean; startAt: string }; onChanged?: (saved: boolean, enabled: boolean) => void; disabled?: boolean; onBusyChange?: (busy: boolean) => void }) {
  const [now] = useState(Date.now);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [override, setOverride] = useState<{ source: string; enabled: boolean } | null>(null);
  const source = `${outing.id}:${outing.isSaved}:${outing.reminderEnabled}`;
  const enabled = override?.source === source ? override.enabled : outing.reminderEnabled;
  async function toggle() {
    if (busy || disabled) return;
    setBusy(true); onBusyChange?.(true); setError("");
    try {
      if (!outing.isSaved) { await saveOuting(outing.id); onChanged?.(true, false); }
      const result = await setOutingReminder(outing.id, !enabled);
      setOverride({ source, enabled: result.reminderEnabled });
      onChanged?.(true, result.reminderEnabled);
    } catch (e) { setError(getApiError(e).message); }
    finally { setBusy(false); onBusyChange?.(false); }
  }
  return <span className="outing-reminder-control">
    <button type="button" className={`outing-reminder-toggle outing-reminder-icon ${enabled ? "is-enabled" : ""}`} disabled={busy || disabled || new Date(outing.startAt).getTime() <= now} aria-pressed={enabled} aria-label={enabled ? "Turn off email reminder" : "Email me one day before"} title={enabled ? "Turn off email reminder" : "Email me one day before"} onClick={() => void toggle()}>
      {enabled ? <BellRing size={17} /> : <Bell size={17} />}
    </button>
    {error && <small role="alert">{error}</small>}
  </span>;
}
