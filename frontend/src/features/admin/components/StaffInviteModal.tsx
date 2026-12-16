import { useState } from "react";
import { UserPlus } from "lucide-react";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import { listAccountsPage } from "../api/admin.api";
import {
  createStaffSignupInvitation,
  issueStaffInvitation,
  type ProposedStaffRole,
} from "../api/staff-invitations.api";
import Modal from "./Modal";
import Notice from "./Notice";

import "./admin-workflows.css";

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

interface StaffInviteModalProps {
  onClose: () => void;
  onInvited: (mode: "existing" | "new") => void;
}

function StaffInviteModal({ onClose, onInvited }: StaffInviteModalProps) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ProposedStaffRole>("moderator");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [newAccount, setNewAccount] = useState(false);

  async function submit() {
    setError(null);
    const targetEmail = email.trim().toLowerCase();
    if (!targetEmail) return setError("Enter the account email.");
    if (targetEmail.length > 254 || !EMAIL_PATTERN.test(targetEmail)) {
      return setError("Enter a valid email address.");
    }
    setSending(true);
    try {
      if (newAccount) {
        await createStaffSignupInvitation(targetEmail, role);
        onInvited("new");
        return;
      }
      const page = await listAccountsPage({
        search: targetEmail,
        role: "all",
        state: "all",
        page: 1,
      });
      const account = page.users.find(
        (candidate) => candidate.email.toLowerCase() === targetEmail
      );
      if (!account) {
        setError("No student, organizer, or moderator account uses that email.");
        return;
      }
      if (account.deletedAt || account.accountState !== "active") {
        setError("Only verified, active accounts can receive a staff invitation.");
        return;
      }
      if (account.role === role) {
        setError("That account already holds the selected role.");
        return;
      }
      await issueStaffInvitation(Number(account.id), role);
      onInvited("existing");
    } catch (caught) {
      setError(getApiError(caught).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal
      title="Invite a staff member"
      description={newAccount ? "Email a signup link to someone without an account." : "Invite an existing account to switch roles."}
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button type="button" className="admin-button" onClick={onClose} disabled={sending}>
            Cancel
          </button>
          <button type="button" className="admin-button admin-button--primary"
            onClick={() => void submit()} disabled={sending}>
            {sending ? "Creating…" : "Create invitation"}
          </button>
        </>
      }
    >
      <div className="admin-workflow-ribbon">
        <span className="admin-workflow-ribbon__step">
          <span className="admin-workflow-ribbon__dot">1</span>
          {newAccount ? "Email signup link" : "Find an existing account"}
        </span>
        <span className="admin-workflow-ribbon__arrow" aria-hidden="true">→</span>
        <span className="admin-workflow-ribbon__step">
          <span className="admin-workflow-ribbon__dot">2</span>
          {newAccount ? "Verify & set password" : "Choose the staff role"}
        </span>
        <span className="admin-workflow-ribbon__arrow" aria-hidden="true">→</span>
        <span className="admin-workflow-ribbon__step">
          <span className="admin-workflow-ribbon__dot">3</span>
          {newAccount ? "Accept role at /invitations" : "They accept and sign in again"}
        </span>
      </div>

      {error && <Notice tone="error" title="Couldn't send invitation">{error}</Notice>}

      <Notice tone="info" title={newAccount ? "New person sets their own password" : "The current role stays active until acceptance"}>
        {newAccount
          ? "A private signup link is sent by email. The recipient sets their own password, verifies their email, then accepts the staff invitation. No staff access is granted before acceptance."
          : <>The recipient sees the invitation on their profile or at <code>/invitations</code>.
            Acceptance switches the active role, keeps earlier activity and requires a fresh login.</>}
      </Notice>

      <div className="admin-modal-card">
        <div className="admin-modal-card__head">
          <span className="admin-modal-card__icon" aria-hidden="true">
            <UserPlus size={18} />
          </span>
          <div>
            <h3>Invitation details</h3>
            <p>Choose who receives the invitation and which staff role to offer.</p>
          </div>
        </div>

        <div className="admin-modal-form">
          <label className="admin-field" htmlFor="invite-new-account">
            <span>Recipient</span>
            <select id="invite-new-account" value={newAccount ? "new" : "existing"}
              onChange={(event) => {
                setNewAccount(event.target.value === "new");
                setError(null);
              }}>
              <option value="existing">Existing account</option>
              <option value="new">New person — email signup link</option>
            </select>
          </label>

          <div className="admin-modal-form__grid">
            <label className="admin-field" htmlFor="staff-invite-email">
              <span>{newAccount ? "New person's email" : "Account email"}</span>
              <input id="staff-invite-email" type="email" value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@example.com" autoComplete="off" maxLength={254} />
              <span className="admin-field__hint">
                {newAccount ? "This email must not already have an account." : "This email must belong to an existing account."}
              </span>
            </label>

            <label className="admin-field" htmlFor="staff-invite-role">
              <span>Proposed role</span>
              <select id="staff-invite-role" value={role}
                onChange={(event) => setRole(event.target.value as ProposedStaffRole)}>
                <option value="moderator">Moderator</option>
                <option value="administrator">Administrator</option>
              </select>
              <span className="admin-field__hint">
                Invitations create regular administrators, never the absolute administrator.
              </span>
            </label>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default StaffInviteModal;
