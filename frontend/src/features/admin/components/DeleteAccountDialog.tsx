import { useState } from "react";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import { deleteAccount } from "../api/admin.api";
import ConfirmDialog from "./ConfirmDialog";

interface DeleteAccountDialogProps {
  accountId: string;
  accountName: string;
  onClose: () => void;
  onDeleted: () => void;
}

const MIN_DELETION_PASSWORD_LENGTH = 12;

/** Confirms anonymization with the separate owner-controlled password. */
function DeleteAccountDialog({
  accountId,
  accountName,
  onClose,
  onDeleted,
}: DeleteAccountDialogProps) {
  const [password, setPassword] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmDelete() {
    if (isBusy) return;
    if (password.length < MIN_DELETION_PASSWORD_LENGTH) {
      setError(`Enter the owner deletion password (at least ${MIN_DELETION_PASSWORD_LENGTH} characters).`);
      return;
    }

    setIsBusy(true);
    setError(null);
    try {
      await deleteAccount(accountId, password);
      onDeleted();
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <ConfirmDialog
      title="Delete this account?"
      confirmLabel="Delete account"
      tone="danger"
      isBusy={isBusy}
      error={error}
      onConfirm={() => void confirmDelete()}
      onClose={() => {
        if (!isBusy) onClose();
      }}
    >
      <p>
        This deletes <strong>{accountName}</strong>&apos;s account access and personal
        details. Their sessions end, public posts are hidden, and historical
        records remain under “Deleted user.” Their email can be used for a new
        signup.
      </p>
      <p className="admin-muted">
        There is no restore action. Enter the separate owner deletion password
        to continue.
      </p>
      {/* Keep password managers from pairing this owner secret with directory search.
          Submission remains an explicit click on the confirmation button. */}
      <form autoComplete="off" onSubmit={(event) => event.preventDefault()}>
        <label className="admin-field" htmlFor="account-deletion-password">
          <span>Owner deletion password</span>
          <input
            id="account-deletion-password"
            name="owner-deletion-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={MIN_DELETION_PASSWORD_LENGTH}
            autoComplete="new-password"
            disabled={isBusy}
            required
          />
        </label>
      </form>
    </ConfirmDialog>
  );
}

export default DeleteAccountDialog;
