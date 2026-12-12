import { useState } from "react";

import Modal from "./Modal";
import Notice from "./Notice";

import "./admin-workflows.css";

interface StaffInviteModalProps {
  onClose: () => void;
}

type InviteRole = "moderator" | "administrator";

function StaffInviteModal({ onClose }: StaffInviteModalProps) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteRole>("moderator");
  const [note, setNote] = useState("");

  return (
    <Modal
      title="Invite a staff member"
      description="Invite an existing account to switch into a staff role."
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button type="button" className="admin-button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="admin-button admin-button--primary"
            disabled
            title="Staff invitations require a backend endpoint."
          >
            Send invitation
          </button>
        </>
      }
    >
      <div className="admin-workflow-ribbon">
        <span className="admin-workflow-ribbon__step">
          <span className="admin-workflow-ribbon__dot">1</span>
          Find an existing account
        </span>
        <span className="admin-workflow-ribbon__arrow" aria-hidden="true">
          →
        </span>
        <span className="admin-workflow-ribbon__step">
          <span className="admin-workflow-ribbon__dot">2</span>
          Choose the staff role
        </span>
        <span className="admin-workflow-ribbon__arrow" aria-hidden="true">
          →
        </span>
        <span className="admin-workflow-ribbon__step">
          <span className="admin-workflow-ribbon__dot">3</span>
          They accept and sign in again
        </span>
        <span className="admin-workflow-ribbon__badge admin-preview-badge">
          UI preview
        </span>
      </div>

      <Notice tone="info" title="Invitations are not connected yet">
        The agreed flow keeps the person&apos;s current role until they accept.
        Accepting switches their active role and requires a fresh login. The
        submit button stays disabled until the invitation API exists.
      </Notice>

      <div className="admin-modal-form">
        <label className="admin-field" htmlFor="staff-invite-email">
          <span>Account email</span>
          <input
            id="staff-invite-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@example.com"
            autoComplete="off"
            maxLength={254}
          />
          <span className="admin-field__hint">
            The account must already exist. New staff are not created directly.
          </span>
        </label>

        <label className="admin-field" htmlFor="staff-invite-role">
          <span>Proposed role</span>
          <select
            id="staff-invite-role"
            value={role}
            onChange={(event) => setRole(event.target.value as InviteRole)}
          >
            <option value="moderator">Moderator</option>
            <option value="administrator">Administrator</option>
          </select>
        </label>

        <label className="admin-field" htmlFor="staff-invite-note">
          <span>Short note (optional)</span>
          <textarea
            id="staff-invite-note"
            rows={3}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={300}
            placeholder="Why are you inviting this person?"
          />
          <span className="admin-field__hint">
            {note.length}/300 characters
          </span>
        </label>
      </div>

      <Notice tone="warning" title="Guards still required">
        The backend must reject duplicate invitations, block self-invites and
        prevent removal of the last active administrator. None of those checks
        live in the browser.
      </Notice>
    </Modal>
  );
}

export default StaffInviteModal;
