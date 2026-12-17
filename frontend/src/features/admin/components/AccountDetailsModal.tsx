
import { useEffect, useState } from "react";

import { getInitials } from "../../../shared/utils/initials";
import {
  ROLE_LABELS,
  SANCTION_REVOKE_LABELS,
  SANCTION_TYPE_LABELS,
} from "../config/adminPresentation";
import {
  activateAdminAccount,
  deactivateAdminAccount,
  getAccountDetail,
  issueAccountSanction,
} from "../api/admin.api";
import useAccountSanctions from "../hooks/useAccountSanctions";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import type {
  AccountDetail,
  AccountDirectoryEntry,
  AccountSanction,
  AccountSanctionType,
} from "../types/admin.types";
import { formatAdminDate } from "../utils/formatAdminDate";
import CollapsibleSection from "./CollapsibleSection";
import ConfirmDialog from "./ConfirmDialog";
import DeleteAccountDialog from "./DeleteAccountDialog";
import Modal from "./Modal";
import Notice from "./Notice";
import SanctionList from "./SanctionList";
import { AccountStateBadge, ApprovalBadge, StatusBadge } from "./StatusBadge";
import { EmailCell } from "./WorkspaceUI";

import "./admin-modal.css";

interface AccountDetailsModalProps {
  account: AccountDirectoryEntry;
  onClose: () => void;
  onAccountChanged: (message?: string) => void;
  onDeleted?: () => void;
}

function AccountDetailsModal({
  account,
  onClose,
  onAccountChanged,
  onDeleted,
}: AccountDetailsModalProps) {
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
  } = useAccountSanctions(account.id);

  const [sanctionToRevoke, setSanctionToRevoke] =
    useState<AccountSanction | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [detail, setDetail] = useState<AccountDetail | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);
  const [sanctionType, setSanctionType] =
    useState<AccountSanctionType>("warning");
  const [sanctionReason, setSanctionReason] = useState("");
  const [sanctionFormError, setSanctionFormError] = useState<string | null>(null);
  const [confirmIssueOpen, setConfirmIssueOpen] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [issueError, setIssueError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [deactivateReason, setDeactivateReason] = useState("");
  const [stateBusy, setStateBusy] = useState(false);
  const [stateError, setStateError] = useState<string | null>(null);
  const logoUrl = detail?.organizer?.organization?.logoUrl;
  const avatarUrl =
    account.profilePhotoUrl ?? detail?.profilePhotoUrl ?? logoUrl;

  useEffect(() => {
    let active = true;

    void getAccountDetail(account.id).then(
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
  }, [account.id]);

  async function confirmRevoke() {
    if (!sanctionToRevoke) return;

    const revoked = await revoke(sanctionToRevoke.id);

    if (revoked) {
      setSanctionToRevoke(null);
      setNotice("Sanction revoked. The account state was recalculated.");
      void getAccountDetail(account.id)
        .then(setDetail)
        .catch(() => setDetail(null));
      onAccountChanged();
    }
  }

  function closeConfirm() {
    setSanctionToRevoke(null);
    clearActionError();
  }

  function reviewIssue() {
    const trimmed = sanctionReason.trim();

    if (!trimmed || trimmed.length > 2000) {
      setSanctionFormError("Provide a reason of 1–2000 characters.");
      return;
    }

    setSanctionFormError(null);
    setIssueError(null);
    setConfirmIssueOpen(true);
  }

  async function confirmIssue() {
    if (issuing) return;

    setIssuing(true);
    setIssueError(null);

    try {
      await issueAccountSanction(
        account.id,
        sanctionType,
        sanctionReason.trim()
      );

      setConfirmIssueOpen(false);
      setNotice(`${SANCTION_TYPE_LABELS[sanctionType]} recorded.`);
      setSanctionReason("");

      refetch();

      void getAccountDetail(account.id)
        .then(setDetail)
        .catch(() => setDetail(null));

      onAccountChanged();
    } catch (err) {
      setIssueError(getApiError(err).message);
    } finally {
      setIssuing(false);
    }
  }

  async function confirmDeactivate() {
    if (stateBusy) return;
    const reason = deactivateReason.trim();
    if (!reason || reason.length > 1000) {
      setStateError("Provide a reason of 1–1000 characters.");
      return;
    }
    setStateBusy(true);
    setStateError(null);
    try {
      await deactivateAdminAccount(account.id, reason);
      const message = `${account.fullName}'s account was deactivated. Active sessions were revoked.`;
      setDeactivateOpen(false);
      setDeactivateReason("");
      setNotice(message);
      onAccountChanged(message);
      void getAccountDetail(account.id)
        .then(setDetail)
        .catch(() => undefined);
    } catch (err) {
      setStateError(getApiError(err).message);
    } finally {
      setStateBusy(false);
    }
  }

  async function activate() {
    if (stateBusy) return;
    setStateBusy(true);
    setStateError(null);
    try {
      await activateAdminAccount(account.id);
      const message = `${account.fullName}'s account was reactivated.`;
      setNotice(message);
      onAccountChanged(message);
      void getAccountDetail(account.id)
        .then(setDetail)
        .catch(() => undefined);
    } catch (err) {
      setStateError(getApiError(err).message);
    } finally {
      setStateBusy(false);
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
            {avatarUrl && failedLogoUrl !== avatarUrl ? (
              <img
                src={avatarUrl}
                alt=""
                onError={() => setFailedLogoUrl(avatarUrl)}
              />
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
            <AccountStateBadge state={detail?.accountState ?? account.accountState} />
            {account.deletedAt && <StatusBadge tone="danger">Deleted</StatusBadge>}
          </div>
        </div>

        {notice && (
          <Notice tone="success" title="Account updated">
            {notice}
          </Notice>
        )}

        <CollapsibleSection title="Profile facts" defaultOpen>
          {detailError && (
            <Notice tone="error" title="Couldn't load account details">
              {detailError}
            </Notice>
          )}

          {!detail && !detailError && (
            <div className="admin-inline-loading" role="status">
              <span className="admin-spinner" aria-hidden="true" />
              Loading account details…
            </div>
          )}

          <div className="admin-detail-grid">
            <div className="admin-detail">
              <span className="admin-detail__label">Account ID</span>
              <span className="admin-detail__value">#{account.id}</span>
            </div>
            {detail && (
              <>
                {detail.deletedAt && (
                  <>
                    <div className="admin-detail">
                      <span className="admin-detail__label">Deleted</span>
                      <span className="admin-detail__value">
                        {formatAdminDate(detail.deletedAt)}
                      </span>
                    </div>

                    <div className="admin-detail">
                      <span className="admin-detail__label">
                        Deleted by admin
                      </span>
                      <span className="admin-detail__value">
                        {detail.deletedByAdminId
                          ? `#${detail.deletedByAdminId}`
                          : "Unknown"}
                      </span>
                    </div>
                  </>
                )}
                <div className="admin-detail">
                  <span className="admin-detail__label">Contact</span>
                  <span className="admin-detail__value">
                    {detail.contact}
                  </span>
                </div>

                <div className="admin-detail">
                  <span className="admin-detail__label">Gender</span>
                  <span className="admin-detail__value">
                    {detail.gender}
                  </span>
                </div>

                <div className="admin-detail">
                  <span className="admin-detail__label">Created</span>
                  <span className="admin-detail__value">
                    {formatAdminDate(detail.createdAt)}
                  </span>
                </div>

                <div className="admin-detail">
                  <span className="admin-detail__label">
                    Email verified
                  </span>
                  <span className="admin-detail__value">
                    {detail.emailVerifiedAt ? "Yes" : "No"}
                  </span>
                </div>

                {detail.student && (
                  <>
                    <div className="admin-detail">
                      <span className="admin-detail__label">
                        Academic year
                      </span>
                      <span className="admin-detail__value">
                        {detail.student.academicYear}
                      </span>
                    </div>

                    <div className="admin-detail">
                      <span className="admin-detail__label">
                        Budget preference
                      </span>
                      <span className="admin-detail__value">
                        {detail.student.budgetPreference ?? "Not set"}
                      </span>
                    </div>

                    <div className="admin-detail">
                      <span className="admin-detail__label">
                        Onboarding completed
                      </span>
                      <span className="admin-detail__value">
                        {detail.student.onboardingCompletedAt
                          ? formatAdminDate(
                            detail.student.onboardingCompletedAt
                          )
                          : "Not yet"}
                      </span>
                    </div>
                  </>
                )}

                {detail.organizer?.organization && (
                  <>
                    <div className="admin-detail">
                      <span className="admin-detail__label">
                        Organization
                      </span>
                      <span className="admin-detail__value">
                        {detail.organizer.organization.name}
                      </span>
                    </div>

                    <div className="admin-detail">
                      <span className="admin-detail__label">
                        Organization type
                      </span>
                      <span className="admin-detail__value">
                        {detail.organizer.organization.type}
                      </span>
                    </div>
                  </>
                )}

                {detail.moderator && (
                  <>
                    <div className="admin-detail">
                      <span className="admin-detail__label">
                        Moderator approval
                      </span>
                      <span className="admin-detail__value">
                        <ApprovalBadge
                          status={detail.moderator.approvalStatus}
                        />
                      </span>
                    </div>

                    <div className="admin-detail">
                      <span className="admin-detail__label">
                        Requested
                      </span>
                      <span className="admin-detail__value">
                        {formatAdminDate(detail.moderator.requestedAt)}
                      </span>
                    </div>

                    <div className="admin-detail">
                      <span className="admin-detail__label">
                        Decided
                      </span>
                      <span className="admin-detail__value">
                        {formatAdminDate(detail.moderator.decidedAt)}
                      </span>
                    </div>

                    <div className="admin-detail">
                      <span className="admin-detail__label">
                        Created by admin
                      </span>
                      <span className="admin-detail__value">
                        {detail.moderator.createdByAdminId
                          ? `#${detail.moderator.createdByAdminId}`
                          : "Self-registered"}
                      </span>
                    </div>
                  </>
                )}

                {detail.administrator && (
                  <div className="admin-detail">
                    <span className="admin-detail__label">
                      Created by admin
                    </span>
                    <span className="admin-detail__value">
                      {detail.administrator.createdByAdminId
                        ? `#${detail.administrator.createdByAdminId}`
                        : "Primary administrator"}
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
        </CollapsibleSection>

        <CollapsibleSection title="Account activity" defaultOpen>
          {detail ? (
            <div className="admin-mini-stats">
              <div className="admin-mini-stat">
                <strong className="admin-mini-stat__value">
                  {detail.counts.reportsAgainst}
                </strong>
                <span className="admin-mini-stat__label">
                  Reports against
                </span>
              </div>

              <div className="admin-mini-stat">
                <strong className="admin-mini-stat__value">
                  {detail.counts.activeSanctions}
                </strong>
                <span className="admin-mini-stat__label">
                  Active sanctions
                </span>
              </div>

              <div className="admin-mini-stat">
                <strong className="admin-mini-stat__value">
                  {detail.counts.completedOutings}
                </strong>
                <span className="admin-mini-stat__label">
                  Completed outings
                </span>
              </div>
            </div>
          ) : (
            <p className="admin-muted">
              Activity counts are unavailable right now.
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
            emptyMessage="No sanctions have been recorded for this account."
            onRetry={() => void refetch()}
            onRevoke={
              account.deletedAt
                ? undefined
                : (sanction) => {
                  clearActionError();
                  setSanctionToRevoke(sanction);
                }
            }
          />
        </CollapsibleSection>

        <CollapsibleSection title="Account actions" defaultOpen>
          {detail?.deactivationReason && <p className="admin-muted">
            Last manual deactivation: {detail.deactivationReason}
          </p>}
          {!account.deletedAt && (detail?.accountState ?? account.accountState) !== "deactivated" && (
            <form
              className="admin-modal-form"
              onSubmit={(event) => {
                event.preventDefault();
                reviewIssue();
              }}
            >
              <label
                className="admin-field"
                htmlFor="admin-sanction-type"
              >
                <span>Sanction type</span>

                <select
                  id="admin-sanction-type"
                  value={sanctionType}
                  onChange={(event) =>
                    setSanctionType(
                      event.target.value as AccountSanctionType
                    )
                  }
                  disabled={issuing}
                >
                  <option value="warning">Warning</option>
                  <option value="suspension">Suspension</option>
                  <option value="ban">Ban</option>
                </select>
              </label>

              <label
                className="admin-field"
                htmlFor="admin-sanction-reason"
              >
                <span>Reason</span>

                <textarea
                  id="admin-sanction-reason"
                  value={sanctionReason}
                  onChange={(event) =>
                    setSanctionReason(event.target.value)
                  }
                  maxLength={2000}
                  rows={3}
                  required
                  disabled={issuing}
                  placeholder="State the reason for this sanction…"
                />
              </label>

              {sanctionFormError && (
                <Notice tone="error">
                  {sanctionFormError}
                </Notice>
              )}

              <div className="admin-modal-form__actions">
                <span className="admin-muted">
                  Sanctions stay in force until revoked.
                </span>

                <button
                  type="submit"
                  className="admin-button admin-button--danger"
                  disabled={issuing}
                >
                  Review sanction
                </button>
              </div>
            </form>
          )}

          {((detail?.accountState ?? account.accountState) === "suspended" ||
            (detail?.accountState ?? account.accountState) === "banned") && !account.deletedAt && (
            <p className="admin-muted">
              Revoke the active suspension or ban above to restore access.
              The backend recalculates the account state from any remaining
              active sanctions.
            </p>
          )}

          {(detail?.accountState ?? account.accountState) === "deactivated" && (
            <div className="admin-modal-form__actions">
              <span className="admin-muted">
                {account.deletedAt
                  ? "This account was soft-deleted. Its sessions were revoked, its public posts are hidden, and its history is retained for audit. There is no restore action."
                  : "Reactivation is blocked while a suspension or ban is active. Revoked sessions stay revoked, so the person must sign in again."}
              </span>
              {!account.deletedAt && (
                <button
                  type="button"
                  className="admin-button"
                  disabled={stateBusy}
                  onClick={() => void activate()}
                >
                  {stateBusy ? "Activating…" : "Activate account"}
                </button>
              )}
            </div>
          )}
        </CollapsibleSection>

        {!account.deletedAt && (
          <section className="admin-section admin-section--danger">
            <span className="admin-section__eyebrow">Irreversible</span>
            <h3>Danger zone</h3>
            <p className="admin-muted">
              Soft-deleting hides this account and its public posts while keeping
              moderation history. It requires the separate owner deletion
              password and cannot be undone here.
            </p>
            <button
              type="button"
              className="admin-button admin-button--danger"
              onClick={() => setDeleteOpen(true)}
            >
              Delete account
            </button>
            {(detail?.accountState ?? account.accountState) === "active" && (
              <div className="admin-modal-form__actions">
                <span className="admin-muted">
                  Direct deactivation signs this account out everywhere and
                  blocks sign-in until an administrator reactivates it.
                  Sanctions remain separate from this action.
                </span>
                <button
                  type="button"
                  className="admin-button admin-button--danger"
                  disabled={stateBusy}
                  onClick={() => {
                    setStateError(null);
                    setDeactivateReason("");
                    setDeactivateOpen(true);
                  }}
                >
                  Deactivate account
                </button>
              </div>
            )}
            {stateError && !deactivateOpen && (
              <Notice tone="error">{stateError}</Notice>
            )}
          </section>
        )}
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
            Revoke the {sanctionToRevoke.type} for{" "}
            <strong>{account.fullName}</strong>? The record remains in
            sanction history.
          </p>

          <div className="admin-confirm__summary">
            <strong>Reason on record</strong>
            {sanctionToRevoke.reason}
          </div>
        </ConfirmDialog>
      )}
      {confirmIssueOpen && (
        <ConfirmDialog
          title={`Issue ${SANCTION_TYPE_LABELS[sanctionType].toLowerCase()}`}
          confirmLabel={`Issue ${SANCTION_TYPE_LABELS[sanctionType].toLowerCase()}`}
          tone="danger"
          isBusy={issuing}
          error={issueError}
          onConfirm={() => void confirmIssue()}
          onClose={() => {
            if (!issuing) setConfirmIssueOpen(false);
          }}
        >
          <p>
            Issue a {sanctionType} for{" "}
            <strong>{account.fullName}</strong>?
            Suspensions and bans revoke all active sessions immediately.
          </p>

          <div className="admin-confirm__summary">
            <strong>Reason</strong>
            {sanctionReason.trim()}
          </div>
        </ConfirmDialog>
      )}

      {deactivateOpen && (
        <ConfirmDialog
          title={`Deactivate ${account.fullName}?`}
          confirmLabel="Deactivate account"
          tone="danger"
          isBusy={stateBusy}
          error={stateError}
          onConfirm={() => void confirmDeactivate()}
          onClose={() => {
            if (!stateBusy) {
              setDeactivateOpen(false);
              setStateError(null);
            }
          }}
        >
          <p>
            Deactivation signs the account out everywhere and blocks sign-in
            until an administrator reactivates it. History and sanctions are
            kept.
          </p>
          <label className="admin-field" htmlFor="account-deactivate-reason">
            <span>Reason (required)</span>
            <textarea
              id="account-deactivate-reason"
              value={deactivateReason}
              rows={3}
              maxLength={1000}
              disabled={stateBusy}
              onChange={(event) => setDeactivateReason(event.target.value)}
            />
          </label>
        </ConfirmDialog>
      )}

      {deleteOpen && (
        <DeleteAccountDialog
          accountId={account.id}
          accountName={account.fullName}
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => {
            setDeleteOpen(false);
            onAccountChanged();
            onDeleted?.();
          }}
        />
      )}
    </>
  );
}

export default AccountDetailsModal;
