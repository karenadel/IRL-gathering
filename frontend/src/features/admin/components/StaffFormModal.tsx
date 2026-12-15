import { useState } from "react";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import { createStaff, updateStaff } from "../api/admin.api";
import type {
  StaffAccount,
  StaffGender,
  StaffRole,
} from "../types/admin.types";
import Modal from "./Modal";
import Notice from "./Notice";

import "./admin-workflows.css";

interface StaffFormModalProps {
  /** Existing staff member to edit; omit to create a new staff account. */
  staff?: StaffAccount;
  onClose: () => void;
  onSaved: (staff: StaffAccount, created: boolean) => void;
}

function StaffFormModal({ staff, onClose, onSaved }: StaffFormModalProps) {
  const isEdit = Boolean(staff);
  const [fullName, setFullName] = useState(staff?.fullName ?? "");
  const [email, setEmail] = useState(staff?.email ?? "");
  const [role, setRole] = useState<StaffRole>(
    staff?.role === "administrator" ? "administrator" : "moderator"
  );
  const [contact, setContact] = useState("");
  const [gender, setGender] = useState<StaffGender | "">("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    if (trimmedName.length < 2) return setError("Enter the staff member's full name.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmedEmail)) {
      return setError("Enter a valid email address.");
    }
    if (contact.trim().length > 40) {
      return setError("Contact must be at most 40 characters.");
    }

    setBusy(true);
    setError(null);
    try {
      if (staff) {
        const response = await updateStaff(staff.id, {
          fullName: trimmedName,
          email: trimmedEmail,
          ...(contact.trim() ? { contact: contact.trim() } : {}),
          ...(gender ? { gender } : {}),
        });
        onSaved(response.user, false);
      } else {
        const response = await createStaff({
          fullName: trimmedName,
          email: trimmedEmail,
          role,
          ...(contact.trim() ? { contact: contact.trim() } : {}),
          ...(gender ? { gender } : {}),
        });
        onSaved(response.user, true);
      }
    } catch (caught) {
      setError(getApiError(caught).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={isEdit ? `Edit ${staff?.fullName}` : "Create staff account"}
      description={
        isEdit
          ? "Update this staff member's identity details. Roles cannot be changed here."
          : "Create a moderator or administrator account and send a password-reset email."
      }
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button
            type="button"
            className="admin-button"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="admin-staff-form"
            className="admin-button admin-button--primary"
            disabled={busy}
          >
            {busy ? "Saving…" : isEdit ? "Save changes" : "Create account"}
          </button>
        </>
      }
    >
      <form
        id="admin-staff-form"
        className="admin-modal-form"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <label className="admin-field" htmlFor="admin-staff-name">
          <span>Full name</span>
          <input
            id="admin-staff-name"
            value={fullName}
            minLength={2}
            maxLength={120}
            required
            disabled={busy}
            onChange={(event) => setFullName(event.target.value)}
          />
        </label>

        <label className="admin-field" htmlFor="admin-staff-email">
          <span>Email</span>
          <input
            id="admin-staff-email"
            type="email"
            value={email}
            maxLength={200}
            required
            disabled={busy}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>

        {!isEdit && (
          <label className="admin-field" htmlFor="admin-staff-role">
            <span>Role</span>
            <select
              id="admin-staff-role"
              value={role}
              disabled={busy}
              onChange={(event) => setRole(event.target.value as StaffRole)}
            >
              <option value="moderator">Moderator</option>
              <option value="administrator">Administrator</option>
            </select>
          </label>
        )}

        <label className="admin-field" htmlFor="admin-staff-contact">
          <span>Contact (optional)</span>
          <input
            id="admin-staff-contact"
            value={contact}
            maxLength={40}
            disabled={busy}
            onChange={(event) => setContact(event.target.value)}
          />
        </label>

        <label className="admin-field" htmlFor="admin-staff-gender">
          <span>Gender (optional)</span>
          <select
            id="admin-staff-gender"
            value={gender}
            disabled={busy}
            onChange={(event) =>
              setGender(event.target.value as StaffGender | "")
            }
          >
            <option value="">Not specified</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="prefer_not_to_say">Prefer not to say</option>
          </select>
        </label>

        {error && <Notice tone="error">{error}</Notice>}
      </form>
    </Modal>
  );
}

export default StaffFormModal;
