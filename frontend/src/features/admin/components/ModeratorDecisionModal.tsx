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
  onSubmit: () => Promise<boolean>;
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
  const isApprove = decision === "approved";

  async function handleConfirm() {
    const succeeded = await onSubmit();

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

      <Notice tone="info" title="No reason is recorded">
        <p>
          The backend records the decision only. Neither approval nor rejection
          stores a message, so this dialog has no reason field.
        </p>
      </Notice>

      {error && <Notice tone="error">{error}</Notice>}
    </Modal>
  );
}

export default ModeratorDecisionModal;
