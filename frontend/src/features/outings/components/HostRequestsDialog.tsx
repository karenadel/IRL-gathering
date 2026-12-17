import { useEffect, useState } from "react";
import Modal from "../../admin/components/Modal";
import { approveParticipation, rejectParticipation, getParticipationRequests } from "../services/outingService";
import type { ParticipationRequestItem } from "../types/outing.types";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { refreshNotifications } from "../../notifications/notification-context";

export default function HostRequestsDialog({ outingId, onClose, onChanged }: { outingId: string; onClose: () => void; onChanged: () => void }) {
  const [items, setItems] = useState<ParticipationRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    getParticipationRequests(outingId, "pending").then(result => { if (active) setItems(result.requests); })
      .catch(e => { if (active) setError(getApiError(e).message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [outingId, retry]);
  async function decide(id: string, accept: boolean) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      await (accept ? approveParticipation : rejectParticipation)(outingId, id);
      setItems(old => old.filter(item => item.studentId !== id));
      onChanged(); refreshNotifications();
    } catch (e) { setError(getApiError(e).message); }
    finally { setBusy(false); }
  }
  return <Modal title="Join requests" onClose={onClose}>
    {error && <p role="alert" className="outing-inline-error">{error}<button type="button" className="admin-button" disabled={busy} onClick={() => { setError(""); setLoading(true); setRetry(x => x + 1); }}>Retry</button></p>}
    {loading ? <p role="status">Loading requests…</p> : !items.length ? <p>No pending requests.</p> : <div className="host-request-list">{items.map(item => <div className="host-request-row" key={item.studentId}>
      <div><strong>{item.fullName}</strong><small>{new Date(item.requestedAt).toLocaleDateString()}</small></div>
      <div><button type="button" className="admin-button" disabled={busy || !item.studentId} onClick={() => void decide(item.studentId!, false)}>Decline</button><button type="button" className="admin-button admin-button--primary" disabled={busy || !item.studentId} onClick={() => void decide(item.studentId!, true)}>Accept</button></div>
    </div>)}</div>}
  </Modal>;
}
