import { useState } from "react";

import type {
  ModeratorDecision,
  ModeratorStaff,
} from "../types/admin.types";
import Modal from "./Modal";
import Notice from "./Notice";

import "./admin-modal.css";

interface ModeratorDecisionModalProps {
  request: ModeratorStaff;
  decision: ModeratorDecision;
  onClose: () => void;
  onSubmit: (reason: string) => Promise<boolean>;
  isBusy: boolean;
  error: string | null;
}

function ModeratorDecisionModal({
  request,
  decision,
  onClose,
  onSubmit,
  isBusy,
  error,
}: ModeratorDecisionModalProps) {
  const [reason, setReason] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const isApprove = decision === "approved";

  async function handleConfirm() {
    const trimmedReason = isApprove ? "" : reason.trim();

    if (trimmedReason.length > 1000) {
      setValidationError("Use 1000 characters or fewer.");
      return;
    }

    setValidationError(null);
    const succeeded = await onSubmit(trimmedReason);

    if (succeeded) onClose();
  }

  return (
    <Modal
      title={isApprove ? "Approve moderator application" : "Reject moderator application"}
      description={`${request.fullName} · ${request.email}`}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="admin-button"
            onClick={onClose}
            disabled={isBusy}
          >
            Cancel
          </button>

          <button
            type="button"
            className={`admin-button ${
              isApprove ? "admin-button--primary" : "admin-button--danger"
            }`}
            onClick={() => void handleConfirm()}
            disabled={isBusy}
          >
            {isBusy
              ? "Saving…"
              : isApprove
                ? "Approve application"
                : "Reject application"}
          </button>
        </>
      }
    >
      <p>
        {isApprove
          ? "Approving gives this moderator access to the moderator workspace."
          : "Rejecting closes this application. The applicant will see the rejected state when they sign in."}
      </p>

      {!isApprove && (
        <>
          <label className="admin-field" htmlFor="moderator-decision-reason">
            <span>Reason (optional)</span>
            <textarea
              id="moderator-decision-reason"
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setValidationError(null);
              }}
              maxLength={1000}
              rows={4}
              placeholder="Explain why the application was rejected"
              disabled={isBusy}
            />
          </label>
          <p className="admin-field__hint">{reason.length}/1000 characters</p>
        </>
      )}

      {validationError && <Notice tone="error">{validationError}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
    </Modal>
  );
}

export default ModeratorDecisionModal;
