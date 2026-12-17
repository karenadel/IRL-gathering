import { useState } from "react";
import { Bookmark } from "lucide-react";
import ReminderButton from "./ReminderButton";
import { saveOuting, unsaveOuting } from "../services/outingService";
import { getApiError } from "../../../shared/utils/getErrorMessage";

export default function OutingSaveIcons({ outing, onChanged }: { outing: { id: string; startAt: string; isSaved: boolean; reminderEnabled: boolean }; onChanged: (saved: boolean, enabled: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  const [reminderBusy, setReminderBusy] = useState(false);
  const [error, setError] = useState("");
  async function toggle() {
    if (busy || reminderBusy) return;
    setBusy(true); setError("");
    try {
      if (outing.isSaved) await unsaveOuting(outing.id);
      else await saveOuting(outing.id);
      onChanged(!outing.isSaved, false);
    } catch (e) { setError(getApiError(e).message); }
    finally { setBusy(false); }
  }
  return <div className="outing-card-icons" onClick={event => event.stopPropagation()}>
    <ReminderButton outing={outing} onChanged={onChanged} disabled={busy} onBusyChange={setReminderBusy} />
    <button type="button" className={`discover-save-button ${outing.isSaved ? "is-saved" : ""}`} disabled={busy || reminderBusy} onClick={() => void toggle()} aria-pressed={outing.isSaved} aria-label={outing.isSaved ? "Unsave outing" : "Save outing"} title={outing.isSaved ? "Unsave outing" : "Save outing"}><Bookmark size={17} fill={outing.isSaved ? "currentColor" : "none"} /></button>
    {error && <small className="outing-icon-error" role="alert">{error}</small>}
  </div>;
}
