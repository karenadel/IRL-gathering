import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Check, CheckCircle2, Mail, ShieldCheck, X } from "lucide-react";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { useAuth } from "../../auth/hooks/useAuth";
import { refreshNotifications } from "../../notifications/notification-context";
import { acceptStaffInvitation, declineStaffInvitation, listMyStaffInvitations, type MyStaffInvitation } from "../../admin/api/staff-invitations.api";
import "./invitations.css";

const roleName = (role: string) => ({ administrator: "Administrator", moderator: "Moderator", student: "Student", organizer: "Organizer" }[role] ?? role);

export default function InvitationsDialog({ onClose }: { onClose: () => void }) {
  const { clearSession } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    element?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      element?.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);
  const navigate = useNavigate();
  const [invitations, setInvitations] = useState<MyStaffInvitation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try { setInvitations((await listMyStaffInvitations()).filter(item => item.status === "pending")); }
    catch (caught) { setError(getApiError(caught).message); }
    finally { setIsLoading(false); }
  }, []);
  useEffect(() => { queueMicrotask(() => void load()); }, [load]);

  async function accept(invitation: MyStaffInvitation) {
    if (busyId) return;
    setBusyId(invitation.id);
    setError(null);
    try {
      await acceptStaffInvitation(invitation.id);
      // Acceptance revokes the server session. Clear local auth before another
      // request can treat this intentional sign-out as an expired session.
      onClose();
      clearSession();
      navigate("/login", { replace: true, state: { roleChanged: true } });
    } catch (caught) { setError(getApiError(caught).message); setBusyId(null); }
  }
  async function decline(invitation: MyStaffInvitation) {
    if (busyId) return;
    setBusyId(invitation.id);
    setError(null);
    try {
      await declineStaffInvitation(invitation.id);
      setInvitations(current => current.filter(item => item.id !== invitation.id));
      refreshNotifications();
    } catch (caught) { setError(getApiError(caught).message); }
    finally { setBusyId(null); }
  }

  return createPortal(<dialog ref={dialog} className="invitations-dialog" aria-labelledby="invitations-title" onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => {
    if (event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
  }}>
    <div className="invitations-content">
      <div className="invitations-heading"><span className="invitations-mark"><Mail size={23}/></span><span className="invitations-count">{isLoading ? "…" : invitations.length} pending</span><button type="button" className="invitations-close" aria-label="Close invitations" onClick={onClose} autoFocus><X size={20}/></button></div>
      <h1 id="invitations-title">Your invitations<span>.</span></h1>
      {error && <div className="invitations-error" role="alert"><span>{error}</span><button type="button" disabled={isLoading || Boolean(busyId)} onClick={() => void load()}>Retry</button></div>}
      {isLoading ? <div className="invitations-empty" role="status">Loading invitations…</div> : invitations.length === 0 ? <div className="invitations-empty"><CheckCircle2 size={35}/><h2>All caught up.</h2><p>No pending staff invitations.</p><button type="button" className="invitations-back" onClick={onClose}>Done</button></div> : <ul className="invitations-list">
        {invitations.map(invitation => <li className="invitation-card" key={invitation.id}>
          <div className="invitation-card-top"><span className="invitation-role-icon"><ShieldCheck size={21}/></span><div><span>You're invited to join as</span><h2>{roleName(invitation.proposedRole)}</h2></div></div>
          <div className="invitation-sender"><span>Invited by</span><strong>{invitation.invitedBy.fullName}</strong><time dateTime={invitation.createdAt}>{new Date(invitation.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</time></div>
          <div className="invitation-role-change" aria-label="Role change"><span>{roleName(invitation.previousRole)}</span><ArrowRight size={15}/><strong>{roleName(invitation.proposedRole)}</strong></div>
          <p className="invitation-security-note">You'll sign in again after accepting.</p>
          <div className="invitation-actions"><button type="button" className="invitation-decline" disabled={Boolean(busyId)} onClick={() => void decline(invitation)}><X size={16}/>Decline</button><button type="button" className="invitation-accept" disabled={Boolean(busyId)} onClick={() => void accept(invitation)}><Check size={16}/>{busyId === invitation.id ? "Working…" : "Accept invitation"}</button></div>
        </li>)}
      </ul>}
    </div>
  </dialog>, document.body);
}
