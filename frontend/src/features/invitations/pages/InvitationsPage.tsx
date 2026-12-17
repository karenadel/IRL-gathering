import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Mail, ShieldCheck, X } from "lucide-react";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { useAuth } from "../../auth/hooks/useAuth";
import { AuthScene } from "../../../components/auth/AuthLayout";
import { refreshNotifications } from "../../notifications/notification-context";
import { acceptStaffInvitation, declineStaffInvitation, listMyStaffInvitations, type MyStaffInvitation } from "../../admin/api/staff-invitations.api";
import "./invitations.css";

const roleName = (role: string) => ({ administrator: "Administrator", moderator: "Moderator", student: "Student", organizer: "Organizer" }[role] ?? role);
const workspace = (role?: string) => role === "administrator" ? "/admin/overview" : role === "moderator" ? "/moderator/overview" : role === "organizer" ? "/organizer/announcements" : "/student/home";

export default function InvitationsPage() {
  const { user, clearSession } = useAuth();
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

  return <>
    <AuthScene mode="login" promo={{ title: "A new role. Same community.", body: "Your next chapter at IRL.", cta: { label: "Back to workspace", to: workspace(user?.role) } }} />
    <div className="invitations-content">
      <div className="invitations-heading"><span className="invitations-mark"><Mail size={23}/></span><span className="invitations-count">{isLoading ? "…" : invitations.length} pending</span></div>
      <h1 className="auth-title">Your invitations.</h1>
      {error && <div className="invitations-error" role="alert"><span>{error}</span><button type="button" disabled={isLoading || Boolean(busyId)} onClick={() => void load()}>Retry</button></div>}
      {isLoading ? <div className="invitations-empty" role="status">Loading invitations…</div> : invitations.length === 0 ? <div className="invitations-empty"><CheckCircle2 size={35}/><h2>All caught up.</h2><p>No pending staff invitations.</p><Link className="invitations-back" to={workspace(user?.role)}><ArrowLeft size={15}/>Back to workspace</Link></div> : <ul className="invitations-list">
        {invitations.map(invitation => <li className="invitation-glass-card" key={invitation.id}>
          <div className="invitation-card-top"><span className="invitation-role-icon"><ShieldCheck size={21}/></span><div><span>You're invited to join as</span><h2>{roleName(invitation.proposedRole)}</h2></div></div>
          <div className="invitation-sender"><span>Invited by</span><strong>{invitation.invitedBy.fullName}</strong><time dateTime={invitation.createdAt}>{new Date(invitation.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</time></div>
          <div className="invitation-role-change" aria-label="Role change"><span>{roleName(invitation.previousRole)}</span><ArrowRight size={15}/><strong>{roleName(invitation.proposedRole)}</strong></div>
          <p className="invitation-security-note">You'll sign in again after accepting.</p>
          <div className="invitation-actions"><button type="button" className="invitation-decline" disabled={Boolean(busyId)} onClick={() => void decline(invitation)}><X size={16}/>Decline</button><button type="button" className="invitation-accept" disabled={Boolean(busyId)} onClick={() => void accept(invitation)}><Check size={16}/>{busyId === invitation.id ? "Working…" : "Accept invitation"}</button></div>
        </li>)}
      </ul>}
    </div>
  </>;
}
