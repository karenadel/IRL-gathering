import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import { useAuth } from "../../auth/hooks/useAuth";
import OnboardingLayout from "../../onboarding/components/OnboardingLayout";
import {
  acceptStaffInvitation,
  declineStaffInvitation,
  listMyStaffInvitations,
  type MyStaffInvitation,
} from "../../admin/api/staff-invitations.api";

import "../../quests/pages/quests.css";

const ROLE_LABEL = { moderator: "moderator", administrator: "administrator" } as const;

function InvitationsPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [invitations, setInvitations] = useState<MyStaffInvitation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [acceptedRole, setAcceptedRole] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setInvitations(await listMyStaffInvitations());
    } catch (caught) {
      setError(getApiError(caught).message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // Defer the first state update so the effect only schedules the fetch.
    queueMicrotask(() => void load());
  }, [load]);

  async function accept(invitation: MyStaffInvitation) {
    setBusyId(invitation.id);
    setError(null);
    try {
      const result = await acceptStaffInvitation(invitation.id);
      setAcceptedRole(result.role);
      setInvitations((current) => current.filter((row) => row.id !== invitation.id));
    } catch (caught) {
      setError(getApiError(caught).message);
    } finally {
      setBusyId(null);
    }
  }

  async function decline(invitation: MyStaffInvitation) {
    setBusyId(invitation.id);
    setError(null);
    try {
      await declineStaffInvitation(invitation.id);
      setInvitations((current) => current.filter((row) => row.id !== invitation.id));
    } catch (caught) {
      setError(getApiError(caught).message);
    } finally {
      setBusyId(null);
    }
  }

  async function signInAgain() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <OnboardingLayout
      title="Staff invitations."
      intro="An administrator can invite your existing account to switch into a staff role. Nothing changes until you accept."
    >
      {error && (
        <div className="quests-alert quests-alert--error" role="alert">
          <p>{error}</p>
          <button type="button" className="quest-btn quest-btn--ghost" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}

      {acceptedRole && (
        <div className="quests-alert quests-alert--success" role="status">
          <div>
            <p>
              Your role is now <strong>{ROLE_LABEL[acceptedRole as "moderator" | "administrator"] ?? acceptedRole}</strong>.
              Your previous session was signed out for safety.
            </p>
            <button type="button" className="quest-btn quest-btn--primary" onClick={() => void signInAgain()}>
              Sign in again
            </button>
          </div>
        </div>
      )}

      {isLoading ? (
        <p className="quests-muted">Loading invitations…</p>
      ) : invitations.length === 0 ? (
        <p className="quests-muted">You have no pending staff invitations.</p>
      ) : (
        <ul className="quest-list">
          {invitations.map((invitation) => (
            <li key={invitation.id} className="quest-card">
              <div className="quest-card__head">
                <div>
                  <h3>{ROLE_LABEL[invitation.proposedRole]}</h3>
                  <p className="quests-muted">
                    Invited by {invitation.invitedBy.fullName} · current role {invitation.previousRole}
                  </p>
                </div>
              </div>
              <p className="quests-muted">
                Accepting switches your active role and signs out your current session.
                If your account has historical activity tied to its current role, the
                server refuses the switch so no records are lost.
              </p>
              <div className="quest-card__actions">
                <button
                  type="button"
                  className="quest-btn quest-btn--ghost"
                  disabled={busyId === invitation.id}
                  onClick={() => void decline(invitation)}
                >
                  Decline
                </button>
                <button
                  type="button"
                  className="quest-btn quest-btn--primary"
                  disabled={busyId === invitation.id}
                  onClick={() => void accept(invitation)}
                >
                  {busyId === invitation.id ? "Working…" : "Accept invitation"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </OnboardingLayout>
  );
}

export default InvitationsPage;
