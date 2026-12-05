import { useState } from "react";

import { getInitials } from "../../../shared/utils/initials";
import { ROLE_LABELS, SANCTION_REVOKE_LABELS } from "../config/adminPresentation";
import useAccountSanctions from "../hooks/useAccountSanctions";
import type {
  AccountDirectoryEntry,
  AccountSanction,
} from "../types/admin.types";
import ConfirmDialog from "./ConfirmDialog";
import Modal from "./Modal";
import Notice from "./Notice";
import SanctionList from "./SanctionList";
import { AccountStateBadge, ApprovalBadge } from "./StatusBadge";

import "./admin-modal.css";

interface AccountDetailsModalProps {
  account: AccountDirectoryEntry;
  onClose: () => void;
  onAccountChanged: () => void;
}

function AccountDetailsModal({
  account,
  onClose,
  onAccountChanged,
}: AccountDetailsModalProps) {
  const {
    sanctions,
    isLoading,
    error,
    actionError,
    pendingRevokeId,
    revoke,
    refetch,
    clearActionError,
  } = useAccountSanctions(account.id);

  const [sanctionToRevoke, setSanctionToRevoke] =
    useState<AccountSanction | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function confirmRevoke() {
    if (!sanctionToRevoke) return;

    const revoked = await revoke(sanctionToRevoke.id);

    if (revoked) {
      setSanctionToRevoke(null);
      setNotice("Sanction revoked. The account state was recalculated.");
      onAccountChanged();
    }
  }

  function closeConfirm() {
    setSanctionToRevoke(null);
    clearActionError();
  }

  return (
    <>
      <Modal
        title={account.fullName}
        description={`${ROLE_LABELS[account.role]} account · ${account.email}`}
        onClose={onClose}
        size="lg"
        footer={
          <button
            type="button"
            className="admin-button"
            onClick={onClose}
          >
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
          <Notice tone="success" title="Account updated">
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

        <Notice tone="info" title="Limited account metadata">
          Account creation date and related reports are not returned by the
          current API, so they are not shown here.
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
            emptyMessage="No sanctions have been recorded for this account."
            onRetry={() => void refetch()}
            onRevoke={(sanction) => {
              clearActionError();
              setSanctionToRevoke(sanction);
            }}
          />
        </section>

        <section className="admin-section">
          <h3>Account actions</h3>

          {account.accountState === "active" && (
            <p className="admin-muted">
              Deactivation is not supported by the current backend, which does
              not expose an endpoint that changes an account state directly.
              Use sanctions when an account needs to be restricted.
            </p>
          )}

          {(account.accountState === "suspended" ||
            account.accountState === "banned") && (
            <p className="admin-muted">
              Revoke the active suspension or ban above to restore access. The
              backend recalculates the account state from any remaining active
              sanctions.
            </p>
          )}

          {account.accountState === "deactivated" && (
            <p className="admin-muted">
              Reactivation requires backend support. The current API cannot
              change a deactivated account back to active.
            </p>
          )}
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
          onClose={closeConfirm}
        >
          <p>
            This revokes the {sanctionToRevoke.type} for{" "}
            <strong>{account.fullName}</strong>. The sanction record is kept
            with its revocation history; it is not deleted.
          </p>
          <p className="admin-muted">
            Reason on record: {sanctionToRevoke.reason}
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}

export default AccountDetailsModal;
