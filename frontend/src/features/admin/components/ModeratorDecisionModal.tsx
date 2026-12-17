import type {
  ModeratorDecision,
  ModeratorStaff,
} from "../types/admin.types";
import Modal from "./Modal";
import { EmailCell } from "./WorkspaceUI";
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
      description={<>{request.fullName} · <EmailCell email={request.email} /></>}
      tone={isApprove ? "default" : "danger"}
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
      <div className="admin-confirm__body">
        <p>
          {isApprove
            ? "Approving grants this applicant access to the moderator workspace."
            : "Rejecting closes this application and notifies the applicant upon sign-in."}
        </p>

        <div className="admin-confirm__summary">
          <strong>Applicant</strong>
          {request.fullName} (<EmailCell email={request.email} />)
        </div>
      </div>

      {error && (
        <Notice tone="error" className="admin-section">
          {error}
        </Notice>
      )}
    </Modal>
  );
}

export default ModeratorDecisionModal;
