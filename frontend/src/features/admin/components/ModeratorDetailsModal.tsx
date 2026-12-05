import { useState } from "react";

import { requestPasswordReset } from "../../auth/api/auth.api";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { getInitials } from "../../../shared/utils/initials";
import type {
  AccountSanction,
  ModeratorDecision,
  ModeratorStaff,
} from "../types/admin.types";
import { formatAdminDate } from "../utils/formatAdminDate";
import { SANCTION_REVOKE_LABELS } from "../config/adminPresentation";
import useAccountSanctions from "../hooks/useAccountSanctions";
import ConfirmDialog from "./ConfirmDialog";
import Modal from "./Modal";
import Notice from "./Notice";
import SanctionList from "./SanctionList";
import { AccountStateBadge, ApprovalBadge, StatusBadge } from "./StatusBadge";

import "./admin-modal.css";

interface ModeratorDetailsModalProps {
  request: ModeratorStaff;
  onClose: () => void;
  onOpenDecision: (decision: ModeratorDecision) => void;
  onChanged: () => void;
}

function ModeratorDetailsModal({
  request,
  onClose,
  onOpenDecision,
  onChanged,
}: ModeratorDetailsModalProps) {
  const {
    sanctions,
    isLoading,
    error,
    actionError,
    pendingRevokeId,
    revoke,
    refetch,
    clearActionError,
  } = useAccountSanctions(request.userId);

  const [sanctionToRevoke, setSanctionToRevoke] =
    useState<AccountSanction | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function confirmRevoke() {
    if (!sanctionToRevoke) return;

    const revoked = await revoke(sanctionToRevoke.id);

    if (revoked) {
      setSanctionToRevoke(null);
      setNotice("Sanction revoked. The account state was recalculated.");
      onChanged();
    }
  }

  function closeRevokeConfirm() {
    setSanctionToRevoke(null);
    clearActionError();
  }

  async function sendResetCode() {
    setIsSendingReset(true);
    setResetError(null);

    try {
      await requestPasswordReset(request.email);
      setResetConfirmOpen(false);
      setNotice("If the account exists, a password reset code was sent.");
    } catch (err) {
      setResetError(getApiError(err).message);
    } finally {
      setIsSendingReset(false);
    }
  }

  return (
    <>
      <Modal
        title={request.fullName}
        description={`Moderator · ${request.email}`}
        onClose={onClose}
        size="lg"
        footer={
          <>
            <button type="button" className="admin-button" onClick={onClose}>
              Close
            </button>

            {request.status === "pending" && (
              <>
                <button
                  type="button"
                  className="admin-button admin-button--danger"
                  onClick={() => onOpenDecision("rejected")}
                >
                  Reject
                </button>
                <button
                  type="button"
                  className="admin-button admin-button--primary"
                  onClick={() => onOpenDecision("approved")}
                >
                  Approve
                </button>
              </>
            )}
          </>
        }
      >
        <div className="admin-detail-head">
          <span className="admin-detail-head__avatar" aria-hidden="true">
            {getInitials(request.fullName)}
          </span>
          <div>
            <strong>{request.fullName}</strong>
            <span>{request.email}</span>
          </div>
          <ApprovalBadge status={request.status} />
        </div>

        {notice && (
          <Notice tone="success" title="Update complete">
            {notice}
          </Notice>
        )}

        <div className="admin-detail-grid">
          <div className="admin-detail">
            <span className="admin-detail__label">Full name</span>
            <span className="admin-detail__value">{request.fullName}</span>
          </div>

          <div className="admin-detail">
            <span className="admin-detail__label">Email</span>
            <span className="admin-detail__value">{request.email}</span>
          </div>

          <div className="admin-detail">
            <span className="admin-detail__label">Role</span>
            <span className="admin-detail__value">Moderator</span>
          </div>

          <div className="admin-detail">
            <span className="admin-detail__label">Account state</span>
            <span className="admin-detail__value">
              {request.accountState ? (
                <AccountStateBadge state={request.accountState} />
              ) : (
                <StatusBadge
                  tone="neutral"
                  title="Not present in the first 50 moderator directory results."
                >
                  Not listed
                </StatusBadge>
              )}
            </span>
          </div>

          <div className="admin-detail">
            <span className="admin-detail__label">Application status</span>
            <span className="admin-detail__value">
              <ApprovalBadge status={request.status} />
            </span>
          </div>

          <div className="admin-detail">
            <span className="admin-detail__label">User ID</span>
            <span className="admin-detail__value">#{request.userId}</span>
          </div>

          <div className="admin-detail">
            <span className="admin-detail__label">Requested</span>
            <span className="admin-detail__value">
              {formatAdminDate(request.requestedAt)}
            </span>
          </div>

          <div className="admin-detail">
            <span className="admin-detail__label">Decided</span>
            <span className="admin-detail__value">
              {formatAdminDate(request.decidedAt)}
            </span>
          </div>

          {request.decisionReason && (
            <div className="admin-detail admin-detail--full">
              <span className="admin-detail__label">Decision reason</span>
              <span className="admin-detail__value">
                {request.decisionReason}
              </span>
            </div>
          )}
        </div>

        <Notice tone="info" title="Limited staff metadata">
          Contact details, gender, and the creating administrator ID are not
          returned by the current moderator API, so they are not shown here.
        </Notice>

        <section className="admin-section">
          <div className="admin-section__head">
            <h3>Sanctions &amp; history</h3>
          </div>

          <SanctionList
            sanctions={sanctions}
            isLoading={isLoading}
            error={error}
            pendingRevokeId={pendingRevokeId}
            emptyMessage="No sanctions have been recorded for this moderator."
            onRetry={() => void refetch()}
            onRevoke={(sanction) => {
              clearActionError();
              setSanctionToRevoke(sanction);
            }}
          />
        </section>

        <section className="admin-section">
          <h3>Password reset</h3>
          <p className="admin-muted">
            Send a reset code to this moderator&apos;s email using the existing
            forgot-password flow. Stored passwords are never displayed or
            handled by the admin interface.
          </p>

          <button
            type="button"
            className="admin-button"
            onClick={() => {
              setResetError(null);
              setResetConfirmOpen(true);
            }}
          >
            Send password reset code
          </button>
        </section>

        <section className="admin-section">
          <h3>Other staff operations</h3>
          <p className="admin-muted">
            Editing moderator details and directly activating or deactivating
            an account require backend support. Account restrictions can still
            be revoked from the sanctions section above.
          </p>
        </section>
      </Modal>

      {sanctionToRevoke && (
        <ConfirmDialog
          title={SANCTION_REVOKE_LABELS[sanctionToRevoke.type]}
          confirmLabel={SANCTION_REVOKE_LABELS[sanctionToRevoke.type]}
          tone="danger"
          isBusy={pendingRevokeId === sanctionToRevoke.id}
          error={actionError}
          onConfirm={() => void confirmRevoke()}
          onClose={closeRevokeConfirm}
        >
          <p>
            This revokes the {sanctionToRevoke.type} for{" "}
            <strong>{request.fullName}</strong>. The sanction record is kept
            with its revocation history; it is not deleted.
          </p>
        </ConfirmDialog>
      )}

      {resetConfirmOpen && (
        <ConfirmDialog
          title="Send password reset code"
          confirmLabel="Send reset code"
          isBusy={isSendingReset}
          error={resetError}
          onConfirm={() => void sendResetCode()}
          onClose={() => {
            setResetConfirmOpen(false);
            setResetError(null);
          }}
        >
          <p>
            This sends a reset code to <strong>{request.email}</strong> through
            the existing forgot-password flow. You will not see or set their
            password.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}

export default ModeratorDetailsModal;
