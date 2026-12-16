import { useEffect, useState } from "react";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import { createStaff, getAccountDetail, updateStaff } from "../api/admin.api";
import type {
  StaffAccount,
  StaffEditTarget,
  StaffGender,
  StaffRole,
} from "../types/admin.types";
import Modal from "./Modal";
import Notice from "./Notice";

import "./admin-workflows.css";

const CONTACT_PATTERN = /^\+?[0-9][0-9 ()-]{6,38}$/;

interface StaffFormModalProps {
  /** Existing staff member to edit; omit to create a new staff account. */
  staff?: StaffEditTarget;
  onClose: () => void;
  onSaved: (
    staff: StaffAccount,
    created: boolean,
    invitationStatus: "sent" | "failed" | null
  ) => void;
}

function StaffFormModal({ staff, onClose, onSaved }: StaffFormModalProps) {
  const isEdit = Boolean(staff);
  const staffId = staff?.id;
  const [fullName, setFullName] = useState(staff?.fullName ?? "");
  const [email, setEmail] = useState(staff?.email ?? "");
  const [role, setRole] = useState<StaffRole>(
    staff?.role === "administrator" ? "administrator" : "moderator"
  );
  const [contact, setContact] = useState("");
  const [gender, setGender] = useState<StaffGender | "">("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(isEdit);

  useEffect(() => {
    if (!staffId) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setLoadingDetail(true);
      void getAccountDetail(staffId).then(
        (detail) => {
          if (!active) return;
          setFullName(detail.fullName);
          setEmail(detail.email);
          setContact(detail.contact);
          setGender(
            detail.gender === "female" || detail.gender === "male"
              ? detail.gender
              : ""
          );
          setRole(
            detail.role === "administrator" ? "administrator" : "moderator"
          );
          setLoadingDetail(false);
        },
        (caught: unknown) => {
          if (!active) return;
          setError(getApiError(caught).message);
          setLoadingDetail(false);
        }
      );
    });
    return () => {
      active = false;
    };
  }, [staffId]);

  async function submit() {
    if (busy || loadingDetail) return;
    const trimmedName = fullName.trim().replace(/\s+/g, " ");
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedContact = contact.trim();
    if (trimmedName.length < 2 || trimmedName.length > 150) {
      return setError("Enter the staff member's full name (2–150 characters).");
    }
    if (trimmedEmail.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmedEmail)) {
      return setError("Enter a valid email address.");
    }
    if (!CONTACT_PATTERN.test(trimmedContact)) {
      return setError("Enter a valid phone number, for example +201012345678.");
    }
    if (gender !== "female" && gender !== "male") {
      return setError("Select a gender.");
    }

    setBusy(true);
    setError(null);
    try {
      if (staff) {
        const response = await updateStaff(staff.id, {
          fullName: trimmedName,
          email: trimmedEmail,
          contact: trimmedContact,
          gender,
        });
        onSaved(response.user, false, null);
      } else {
        const response = await createStaff({
          fullName: trimmedName,
          email: trimmedEmail,
          role,
          contact: trimmedContact,
          gender,
        });
        onSaved(response.user, true, response.invitation.status);
      }
    } catch (caught) {
      setError(getApiError(caught).message);
    } finally {
      setBusy(false);
    }
  }

  const formDisabled = busy || loadingDetail;

  return (
    <Modal
      title={isEdit ? `Edit ${staff?.fullName}` : "Create staff account"}
      description={
        isEdit
          ? "Update this staff member's identity details. Roles cannot be changed here."
          : "Create a moderator or administrator account and send a password-setup email."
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
            disabled={formDisabled}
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
        {loadingDetail && (
          <Notice tone="info">Loading current staff details…</Notice>
        )}

        <label className="admin-field" htmlFor="admin-staff-name">
          <span>Full name</span>
          <input
            id="admin-staff-name"
            value={fullName}
            minLength={2}
            maxLength={150}
            required
            disabled={formDisabled}
            onChange={(event) => setFullName(event.target.value)}
          />
        </label>

        <label className="admin-field" htmlFor="admin-staff-email">
          <span>Email</span>
          <input
            id="admin-staff-email"
            type="email"
            value={email}
            maxLength={254}
            required
            disabled={formDisabled}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>

        {!isEdit && (
          <label className="admin-field" htmlFor="admin-staff-role">
            <span>Role</span>
            <select
              id="admin-staff-role"
              value={role}
              disabled={formDisabled}
              onChange={(event) => setRole(event.target.value as StaffRole)}
            >
              <option value="moderator">Moderator</option>
              <option value="administrator">Administrator</option>
            </select>
          </label>
        )}

        <label className="admin-field" htmlFor="admin-staff-contact">
          <span>Contact</span>
          <input
            id="admin-staff-contact"
            value={contact}
            maxLength={40}
            required
            placeholder="+201012345678"
            disabled={formDisabled}
            onChange={(event) => setContact(event.target.value)}
          />
        </label>

        <label className="admin-field" htmlFor="admin-staff-gender">
          <span>Gender</span>
          <select
            id="admin-staff-gender"
            value={gender}
            required
            disabled={formDisabled}
            onChange={(event) =>
              setGender(event.target.value as StaffGender | "")
            }
          >
            <option value="" disabled>
              Select gender
            </option>
            <option value="female">Female</option>
            <option value="male">Male</option>
          </select>
        </label>

        {error && <Notice tone="error">{error}</Notice>}
      </form>
    </Modal>
  );
}

export default StaffFormModal;
