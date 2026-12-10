import { useState } from "react";

import { useAuth } from "../../auth/hooks/useAuth";
import { getInitials } from "../../../shared/utils/initials";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import {
  ROLE_LABELS,
  SANCTION_TYPE_LABELS,
} from "../../admin/config/adminPresentation";
import ConfirmDialog from "../../admin/components/ConfirmDialog";
import Modal from "../../admin/components/Modal";
import Notice from "../../admin/components/Notice";
import SanctionList from "../../admin/components/SanctionList";
import {
  AccountStateBadge,
  ApprovalBadge,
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
    return "The warning is recorded in the account history. The account state does not change.";
  }

  return "The account is restricted and all of its active sessions are revoked immediately.";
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
        description={`${ROLE_LABELS[account.role]} account · ${account.email}`}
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
            {getInitials(account.fullName)}
          </span>
          <div>
            <strong>{account.fullName}</strong>
            <span>{account.email}</span>
          </div>
          <AccountStateBadge state={account.accountState} />
        </div>

        {notice && (
          <Notice tone="success" title="Sanction recorded">
            {notice}
          </Notice>
        )}

        <div className="admin-detail-grid">
          <div className="admin-detail">
            <span className="admin-detail__label">Full name</span>
            <span className="admin-detail__value">{account.fullName}</span>
          </div>

          <div className="admin-detail">
            <span className="admin-detail__label">Email</span>
            <span className="admin-detail__value">{account.email}</span>
          </div>

          <div className="admin-detail">
            <span className="admin-detail__label">Role</span>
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

          <div className="admin-detail">
            <span className="admin-detail__label">Account ID</span>
            <span className="admin-detail__value">#{account.id}</span>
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

        <Notice tone="info" title="Standalone sanction">
          <p>
            The moderator API does not accept a report id, so a sanction issued
            here is not linked to a report. Report decisions are unavailable
            until the backend adds report routes. Revocation is
            administrator-only.
          </p>
        </Notice>

        <section className="admin-section">
          <div className="admin-section__head">
            <h3>Sanctions &amp; history</h3>
          </div>

          <SanctionList
            sanctions={sanctions}
            isLoading={isLoading}
            error={error}
            emptyMessage="No sanctions have been recorded for this account."
            onRetry={() => void refetch()}
          />
        </section>

        <section className="admin-section">
          <h3>Issue a sanction</h3>

          {isSelf && (
            <Notice tone="warning" title="You cannot sanction yourself">
              Choose another account from the directory.
            </Notice>
          )}

          {!isSelf && isDeactivated && (
            <Notice tone="warning" title="Deactivated account">
              A deactivated account cannot receive a new sanction. The backend
              rejects this action with <code>ACCOUNT_DEACTIVATED</code>.
            </Notice>
          )}

          {canIssue && (
            <form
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
                <span>Reason</span>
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
              <p className="admin-field__hint">
                Mandatory. {reason.trim().length}/2000 characters.
              </p>

              <p className="admin-muted">{effectFor(type)}</p>

              {formError && <Notice tone="error">{formError}</Notice>}

              <button
                type="submit"
                className="admin-button admin-button--danger"
                disabled={isSubmitting}
              >
                Review sanction
              </button>
            </form>
          )}
        </section>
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
            This records a {SANCTION_TYPE_LABELS[type].toLowerCase()} for{" "}
            <strong>{account.fullName}</strong>. {effectFor(type)}
          </p>
          <p className="admin-muted">Reason: {reason.trim()}</p>
          <p className="admin-muted">
            This is a standalone sanction. It is not linked to a report, and
            only an administrator can revoke it.
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}

export default ModeratorAccountModal;
