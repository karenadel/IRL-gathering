import { useState } from "react";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { editStaffProfile } from "../api/admin.api";
import Modal from "./Modal";
import Notice from "./Notice";

type StaffEditDialogProps = {
  staff: { id: string; fullName: string; contact: string; gender: string };
  onClose: () => void;
  onSaved: () => void;
};

export default function StaffEditDialog({ staff, onClose, onSaved }: StaffEditDialogProps) {
  const [fullName, setFullName] = useState(staff.fullName);
  const [contact, setContact] = useState(staff.contact);
  const [gender, setGender] = useState(staff.gender);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await editStaffProfile(staff.id, { fullName, contact, gender });
      onSaved();
    } catch (caught) {
      setError(getApiError(caught).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Edit staff details" description="Email and role cannot be edited here."
      onClose={onClose} size="lg"
      footer={<>
        <button type="button" className="admin-button" onClick={onClose} disabled={busy}>Cancel</button>
        <button type="submit" form="staff-profile-form" className="admin-button admin-button--primary" disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </button>
      </>}>
      <form id="staff-profile-form" className="admin-modal-form" onSubmit={(event) => {
        event.preventDefault(); void save();
      }}>
        {error && <Notice tone="error">{error}</Notice>}
        <label className="admin-field"><span>Name</span>
          <input value={fullName} onChange={(event) => setFullName(event.target.value)}
            minLength={2} maxLength={150} required disabled={busy} /></label>
        <label className="admin-field"><span>Contact</span>
          <input value={contact} onChange={(event) => setContact(event.target.value)}
            required disabled={busy} /></label>
        <label className="admin-field"><span>Gender</span>
          <select value={gender} onChange={(event) => setGender(event.target.value)} disabled={busy}>
            <option value="female">Female</option><option value="male">Male</option>
          </select></label>
      </form>
    </Modal>
  );
}
