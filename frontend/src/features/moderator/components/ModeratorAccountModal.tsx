import { useState } from "react";

import { useAuth } from "../../auth/hooks/useAuth";
import { getInitials } from "../../../shared/utils/initials";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import {
  ROLE_LABELS,
  SANCTION_TYPE_LABELS,
} from "../../admin/config/adminPresentation";
import ConfirmDialog from "../../admin/components/ConfirmDialog";
import { Skeleton } from "../../../shared/components/Skeleton";
import CollapsibleSection from "../../admin/components/CollapsibleSection";
import Modal from "../../admin/components/Modal";
import { EmailCell } from "../../admin/components/WorkspaceUI";
import Notice from "../../admin/components/Notice";
import SanctionList from "../../admin/components/SanctionList";
import {
  AccountStateBadge,
  ApprovalBadge,
  StatusBadge,
} from "../../admin/components/StatusBadge";
import useAccountSanctions from "../../admin/hooks/useAccountSanctions";
import type {
  AccountDirectoryEntry,
  AccountSanctionType,
} from "../../admin/types/admin.types";
import { issueAccountSanction } from "../api/moderator.api";

import "../../admin/components/admin-modal.css";

interface ModeratorAccountModalProps {
  account: AccountDirectoryEntry;
  onClose: () => void;
  onAccountChanged: (message: string) => void;
}

function effectFor(type: AccountSanctionType): string {
  if (type === "warning") {
    return "Recorded in account history without changing account state.";
  }

  return "Restricts the account and revokes all active sessions immediately.";
}

function ModeratorAccountModal({
  account,
  onClose,
  onAccountChanged,
}: ModeratorAccountModalProps) {
  const { user } = useAuth();
  const {
    sanctions,
    isLoading,
    error,
    fetchedAt,
    refetch,
  } = useAccountSanctions(account.id);

  const [type, setType] = useState<AccountSanctionType>("warning");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isSelf = user?.id === account.id;
  const isDeactivated = account.accountState === "deactivated";
  const canIssue = !isSelf && !isDeactivated;
  const activeSanctionCount = sanctions.filter(
    (sanction) => sanction.revokedAt === null
  ).length;
  const revokedSanctionCount = sanctions.length - activeSanctionCount;

  function updateReason(value: string) {
    setReason(value);
    setFormError(null);
    setNotice(null);
  }

  function updateType(value: AccountSanctionType) {
    setType(value);
    setNotice(null);
  }

  function openConfirm() {
    if (!canIssue) return;

    const trimmed = reason.trim();
    if (trimmed.length === 0) {
      setFormError("A reason is required before a sanction can be issued.");
      return;
    }

    if (trimmed.length > 2000) {
      setFormError("The reason must be 2000 characters or fewer.");
      return;
    }

    setFormError(null);
    setSubmitError(null);
    setConfirmOpen(true);
  }

  function closeConfirm() {
    if (isSubmitting) return;

    setConfirmOpen(false);
    setSubmitError(null);
  }

  async function confirmIssue() {
    if (isSubmitting) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await issueAccountSanction(account.id, {
        type,
        reason: reason.trim(),
      });

      const message = `${SANCTION_TYPE_LABELS[type]} issued for ${account.fullName}.`;
      setConfirmOpen(false);
      setNotice(message);
      setReason("");
      setType("warning");
      refetch();
      onAccountChanged(message);
    } catch (err) {
      setSubmitError(getApiError(err).message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <Modal
        title={account.fullName}
        description={`${ROLE_LABELS[account.role]} · #${account.id}`}
        onClose={onClose}
        size="lg"
        footer={
          <button type="button" className="admin-button" onClick={onClose}>
            Close
          </button>
        }
      >
        <div className="admin-detail-head">
          <span className="admin-detail-head__avatar" aria-hidden="true">
            {account.profilePhotoUrl ? (
              <img src={account.profilePhotoUrl} alt="" />
            ) : (
              getInitials(account.fullName)
            )}
          </span>
          <div className="admin-detail-head__meta">
            <strong>{account.fullName}</strong>
            <EmailCell email={account.email} />
          </div>
          <div className="admin-badge-row">
            <StatusBadge tone="info">{ROLE_LABELS[account.role]}</StatusBadge>
            <AccountStateBadge state={account.accountState} />
          </div>
        </div>

        {notice && (
          <Notice tone="success" title="Sanction recorded">
            {notice}
          </Notice>
        )}

        <CollapsibleSection title="Profile facts" defaultOpen>
          <div className="admin-detail-grid">
            <div className="admin-detail">
              <span className="admin-detail__label">Account ID</span>
              <span className="admin-detail__value">#{account.id}</span>
            </div>

            <div className="admin-detail">
              <span className="admin-detail__label">Email</span>
              <span className="admin-detail__value"><EmailCell email={account.email} /></span>
            </div>

            <div className="admin-detail">
              <span className="admin-detail__label">Account type</span>
              <span className="admin-detail__value">
                {ROLE_LABELS[account.role]}
              </span>
            </div>

            <div className="admin-detail">
              <span className="admin-detail__label">Account state</span>
              <span className="admin-detail__value">
                <AccountStateBadge state={account.accountState} />
              </span>
            </div>

            {account.moderatorApprovalStatus && (
              <div className="admin-detail">
                <span className="admin-detail__label">Moderator approval</span>
                <span className="admin-detail__value">
                  <ApprovalBadge status={account.moderatorApprovalStatus} />
                </span>
              </div>
            )}
          </div>
        </CollapsibleSection>

        <CollapsibleSection title="Account activity" defaultOpen>
          <div className="admin-mini-stats">
            <div className="admin-mini-stat">
              <strong className="admin-mini-stat__value">
                {isLoading ? <Skeleton width={32} height={18} radius={6} /> : sanctions.length}
              </strong>
              <span className="admin-mini-stat__label">Total sanctions</span>
            </div>
            <div className="admin-mini-stat">
              <strong className="admin-mini-stat__value">
                {isLoading ? <Skeleton width={32} height={18} radius={6} /> : activeSanctionCount}
              </strong>
              <span className="admin-mini-stat__label">Active sanctions</span>
            </div>
            <div className="admin-mini-stat">
              <strong className="admin-mini-stat__value">
                {isLoading ? <Skeleton width={32} height={18} radius={6} /> : revokedSanctionCount}
              </strong>
              <span className="admin-mini-stat__label">Revoked sanctions</span>
            </div>
          </div>
        </CollapsibleSection>

        <CollapsibleSection title="Sanctions & history" defaultOpen>
          <SanctionList
            sanctions={sanctions}
            isLoading={isLoading}
            error={error}
            now={fetchedAt}
            emptyMessage="No sanctions have been recorded for this account."
            onRetry={() => void refetch()}
          />
        </CollapsibleSection>

        <CollapsibleSection title="Account actions" defaultOpen>
          {isSelf && (
            <Notice tone="warning" title="You cannot sanction yourself">
              Choose another account from the directory.
            </Notice>
          )}

          {!isSelf && isDeactivated && (
            <Notice tone="warning" title="Deactivated account">
              Deactivated accounts cannot receive a new sanction.
            </Notice>
          )}

          {canIssue && (
            <form
              className="admin-modal-form"
              onSubmit={(event) => {
                event.preventDefault();
                openConfirm();
              }}
            >
              <label
                className="admin-field"
                htmlFor="moderator-sanction-type"
              >
                <span>Sanction type</span>
                <select
                  id="moderator-sanction-type"
                  value={type}
                  onChange={(event) =>
                    updateType(event.target.value as AccountSanctionType)
                  }
                  disabled={isSubmitting}
                >
                  <option value="warning">Warning</option>
                  <option value="suspension">Suspension</option>
                  <option value="ban">Ban</option>
                </select>
              </label>

              <label
                className="admin-field"
                htmlFor="moderator-sanction-reason"
              >
                <span>Reason ({reason.trim().length}/2000)</span>
                <textarea
                  id="moderator-sanction-reason"
                  value={reason}
                  onChange={(event) => updateReason(event.target.value)}
                  maxLength={2000}
                  rows={4}
                  required
                  disabled={isSubmitting}
                  placeholder="Explain why this account is being sanctioned."
                />
              </label>

              {formError && <Notice tone="error">{formError}</Notice>}

              <div className="admin-modal-form__actions">
                <span className="admin-muted">
                  {effectFor(type)} Standalone sanction — only administrators can revoke.
                </span>

                <button
                  type="submit"
                  className="admin-button admin-button--danger"
                  disabled={isSubmitting}
                >
                  Review sanction
                </button>
              </div>
            </form>
          )}
        </CollapsibleSection>
      </Modal>

      {confirmOpen && (
        <ConfirmDialog
          title={`Issue ${SANCTION_TYPE_LABELS[type].toLowerCase()}`}
          confirmLabel={`Issue ${SANCTION_TYPE_LABELS[type].toLowerCase()}`}
          tone="danger"
          isBusy={isSubmitting}
          error={submitError}
          onConfirm={() => void confirmIssue()}
          onClose={closeConfirm}
        >
          <p>
            Record a {SANCTION_TYPE_LABELS[type].toLowerCase()} for{" "}
            <strong>{account.fullName}</strong>? {effectFor(type)}
          </p>
          <div className="admin-confirm__summary">
            <strong>Reason</strong>
            {reason.trim()}
          </div>
        </ConfirmDialog>
      )}
    </>
  );
}

export default ModeratorAccountModal;
