import { useEffect, useState } from "react";

import { requestPasswordReset } from "../../auth/api/auth.api";
import { getAccountDetail } from "../api/admin.api";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { getInitials } from "../../../shared/utils/initials";
import type {
  AccountDetail,
  AccountSanction,
  ModeratorDecision,
  ModeratorStaff,
} from "../types/admin.types";
import { formatAdminDate } from "../utils/formatAdminDate";
import { SANCTION_REVOKE_LABELS } from "../config/adminPresentation";
import useAccountSanctions from "../hooks/useAccountSanctions";
import CollapsibleSection from "./CollapsibleSection";
import ConfirmDialog from "./ConfirmDialog";
import Modal from "./Modal";
import Notice from "./Notice";
import SanctionList from "./SanctionList";
import { AccountStateBadge, ApprovalBadge } from "./StatusBadge";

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
    fetchedAt,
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
  const [detail, setDetail] = useState<AccountDetail | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getAccountDetail(request.userId).then(
      (result) => {
        if (active) setDetail(result);
      },
      (error: unknown) => {
        if (active) setDetailError(getApiError(error).message);
      }
    );
    return () => {
      active = false;
    };
  }, [request.userId]);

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

        <CollapsibleSection title="Application information" defaultOpen>
          {detailError && (
            <Notice tone="error" title="Couldn't load account details">
              {detailError}
            </Notice>
          )}

          <div className="admin-detail-grid">
            <div className="admin-detail">
              <span className="admin-detail__label">User ID</span>
              <span className="admin-detail__value">#{request.userId}</span>
            </div>

            <div className="admin-detail">
              <span className="admin-detail__label">Account state</span>
              <span className="admin-detail__value">
                <AccountStateBadge state={request.accountState} />
              </span>
            </div>

            <div className="admin-detail">
              <span className="admin-detail__label">Application status</span>
              <span className="admin-detail__value">
                <ApprovalBadge status={request.status} />
              </span>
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

            {detail && (
              <>
                <div className="admin-detail">
                  <span className="admin-detail__label">Contact</span>
                  <span className="admin-detail__value">{detail.contact}</span>
                </div>
                <div className="admin-detail">
                  <span className="admin-detail__label">Gender</span>
                  <span className="admin-detail__value">{detail.gender}</span>
                </div>
                <div className="admin-detail">
                  <span className="admin-detail__label">Account created</span>
                  <span className="admin-detail__value">
                    {formatAdminDate(detail.createdAt)}
                  </span>
                </div>
                <div className="admin-detail">
                  <span className="admin-detail__label">Email verified</span>
                  <span className="admin-detail__value">
                    {detail.emailVerifiedAt ? "Yes" : "No"}
                  </span>
                </div>
              </>
            )}
          </div>

          {detail && (
            <p className="admin-table-hint">
              Contact and gender come from the administrator-only account detail
              endpoint. Moderator application decisions record no reason.
            </p>
          )}
        </CollapsibleSection>

        <CollapsibleSection title="Sanctions & history" defaultOpen>
          <SanctionList
            sanctions={sanctions}
            isLoading={isLoading}
            error={error}
            pendingRevokeId={pendingRevokeId}
            now={fetchedAt}
            emptyMessage="No sanctions have been recorded for this moderator."
            onRetry={() => void refetch()}
            onRevoke={(sanction) => {
              clearActionError();
              setSanctionToRevoke(sanction);
            }}
          />
        </CollapsibleSection>

        <CollapsibleSection title="Password reset">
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
        </CollapsibleSection>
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
