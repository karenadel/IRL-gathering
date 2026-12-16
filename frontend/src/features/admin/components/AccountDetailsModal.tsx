import { useEffect, useState } from "react";

import { getInitials } from "../../../shared/utils/initials";
import {
  ROLE_LABELS,
  SANCTION_REVOKE_LABELS,
  SANCTION_TYPE_LABELS,
} from "../config/adminPresentation";
import {
  changeAccountState,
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
import StaffEditDialog from "./StaffEditDialog";
import { AccountStateBadge, ApprovalBadge, StatusBadge } from "./StatusBadge";

import "./admin-modal.css";

interface AccountDetailsModalProps {
  account: AccountDirectoryEntry;
  onClose: () => void;
  onAccountChanged: () => void;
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
  const [sanctionType, setSanctionType] = useState<AccountSanctionType>("warning");
  const [sanctionReason, setSanctionReason] = useState("");
  const [sanctionFormError, setSanctionFormError] = useState<string | null>(null);
  const [confirmIssueOpen, setConfirmIssueOpen] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [issueError, setIssueError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [stateAction, setStateAction] = useState<"deactivate" | "activate" | null>(null);
  const [stateBusy, setStateBusy] = useState(false);
  const [stateError, setStateError] = useState<string | null>(null);
  const logoUrl = detail?.organizer?.organization?.logoUrl;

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
      setNotice("Sanction revoked and account state recalculated.");
      void getAccountDetail(account.id).then(setDetail).catch(() => setDetail(null));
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
      await issueAccountSanction(account.id, sanctionType, sanctionReason.trim());
      setConfirmIssueOpen(false);
      setNotice(`${SANCTION_TYPE_LABELS[sanctionType]} recorded.`);
      setSanctionReason("");
      refetch();
      void getAccountDetail(account.id).then(setDetail).catch(() => setDetail(null));
      onAccountChanged();
    } catch (err) {
      setIssueError(getApiError(err).message);
    } finally {
      setIssuing(false);
    }
  }

  async function confirmStateChange() {
    if (!stateAction || stateBusy) return;
    setStateBusy(true);
    setStateError(null);
    try {
      await changeAccountState(account.id, stateAction);
      setNotice(stateAction === "deactivate" ? "Account deactivated; sessions ended." : "Account activated.");
      setStateAction(null);
      setDetail(await getAccountDetail(account.id));
      onAccountChanged();
    } catch (error) {
      setStateError(getApiError(error).message);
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
            {logoUrl && failedLogoUrl !== logoUrl ? (
              <img src={logoUrl} alt="" onError={() => setFailedLogoUrl(logoUrl)} />
            ) : (
              getInitials(account.fullName)
            )}
          </span>
          <div className="admin-detail-head__meta">
            <strong>{account.fullName}</strong>
            <span>{account.email}</span>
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
                      <span className="admin-detail__value">{formatAdminDate(detail.deletedAt)}</span>
                    </div>
                    <div className="admin-detail">
                      <span className="admin-detail__label">Deleted by admin</span>
                      <span className="admin-detail__value">
                        {detail.deletedByAdminId ? `#${detail.deletedByAdminId}` : "Unknown"}
                      </span>
                    </div>
                  </>
                )}
                <div className="admin-detail">
                  <span className="admin-detail__label">Contact</span>
                  <span className="admin-detail__value">{detail.contact}</span>
                </div>
                <div className="admin-detail">
                  <span className="admin-detail__label">Gender</span>
                  <span className="admin-detail__value">{detail.gender}</span>
                </div>
                <div className="admin-detail">
                  <span className="admin-detail__label">Created</span>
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

                {detail.student && (
                  <>
                    <div className="admin-detail">
                      <span className="admin-detail__label">Academic year</span>
                      <span className="admin-detail__value">
                        {detail.student.academicYear}
                      </span>
                    </div>
                    <div className="admin-detail">
                      <span className="admin-detail__label">Budget preference</span>
                      <span className="admin-detail__value">
                        {detail.student.budgetPreference ?? "Not set"}
                      </span>
                    </div>
                    <div className="admin-detail">
                      <span className="admin-detail__label">Onboarding completed</span>
                      <span className="admin-detail__value">
                        {detail.student.onboardingCompletedAt
                          ? formatAdminDate(detail.student.onboardingCompletedAt)
                          : "Not yet"}
                      </span>
                    </div>
                  </>
                )}

                {detail.organizer?.organization && (
                  <>
                    <div className="admin-detail">
                      <span className="admin-detail__label">Organization</span>
                      <span className="admin-detail__value">
                        {detail.organizer.organization.name}
                      </span>
                    </div>
                    <div className="admin-detail">
                      <span className="admin-detail__label">Organization type</span>
                      <span className="admin-detail__value">
                        {detail.organizer.organization.type}
                      </span>
                    </div>
                  </>
                )}

                {detail.moderator && (
                  <>
                    <div className="admin-detail">
                      <span className="admin-detail__label">Moderator approval</span>
                      <span className="admin-detail__value">
                        <ApprovalBadge status={detail.moderator.approvalStatus} />
                      </span>
                    </div>
                    <div className="admin-detail">
                      <span className="admin-detail__label">Requested</span>
                      <span className="admin-detail__value">
                        {formatAdminDate(detail.moderator.requestedAt)}
                      </span>
                    </div>
                    <div className="admin-detail">
                      <span className="admin-detail__label">Decided</span>
                      <span className="admin-detail__value">
                        {formatAdminDate(detail.moderator.decidedAt)}
                      </span>
                    </div>
                    <div className="admin-detail">
                      <span className="admin-detail__label">Created by admin</span>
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
                    <span className="admin-detail__label">Created by admin</span>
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
                <span className="admin-mini-stat__label">Reports against</span>
              </div>
              <div className="admin-mini-stat">
                <strong className="admin-mini-stat__value">
                  {detail.counts.activeSanctions}
                </strong>
                <span className="admin-mini-stat__label">Active sanctions</span>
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
            onRevoke={account.deletedAt ? undefined : (sanction) => {
              clearActionError();
              setSanctionToRevoke(sanction);
            }}
          />
        </CollapsibleSection>

        <CollapsibleSection title="Account actions" defaultOpen>
          {!account.deletedAt && account.role === "moderator" &&
            detail?.moderator?.approvalStatus === "approved" && (
            <div className="admin-modal-form__actions">
              <span className="admin-muted">Edit moderator name, contact and gender. Email and role stay unchanged.</span>
              <button type="button" className="admin-button" onClick={() => setEditOpen(true)}>Edit staff details</button>
            </div>
          )}
          {!account.deletedAt && (detail?.accountState === "active" || detail?.accountState === "deactivated") && (
            <div className="admin-modal-form__actions">
              <span className="admin-muted">Deactivation pauses access without deleting the account.</span>
              <button type="button" className="admin-button"
                onClick={() => setStateAction(detail.accountState === "active" ? "deactivate" : "activate")}>
                {detail.accountState === "active" ? "Deactivate account" : "Activate account"}
              </button>
            </div>
          )}
          {!account.deletedAt && (detail?.accountState ?? account.accountState) !== "deactivated" && (
            <form
              className="admin-modal-form"
              onSubmit={(event) => {
                event.preventDefault();
                reviewIssue();
              }}
            >
              <label className="admin-field" htmlFor="admin-sanction-type">
                <span>Sanction type</span>
                <select
                  id="admin-sanction-type"
                  value={sanctionType}
                  onChange={(event) =>
                    setSanctionType(event.target.value as AccountSanctionType)
                  }
                  disabled={issuing}
                >
                  <option value="warning">Warning</option>
                  <option value="suspension">Suspension</option>
                  <option value="ban">Ban</option>
                </select>
              </label>

              <label className="admin-field" htmlFor="admin-sanction-reason">
                <span>Reason</span>
                <textarea
                  id="admin-sanction-reason"
                  value={sanctionReason}
                  onChange={(event) => setSanctionReason(event.target.value)}
                  maxLength={2000}
                  rows={3}
                  required
                  disabled={issuing}
                  placeholder="State the reason for this sanction…"
                />
              </label>

              {sanctionFormError && <Notice tone="error">{sanctionFormError}</Notice>}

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
            (detail?.accountState ?? account.accountState) === "banned") && (
            <p className="admin-muted">
              Revoke the active suspension or ban above to restore access.
            </p>
          )}

          {detail?.accountState === "deactivated" && (
            <p className="admin-muted">
              {account.deletedAt
                ? "This account was soft-deleted. Its sessions were revoked, its public posts are hidden, and its history is retained for audit. There is no restore action."
                : "This account is paused. Activate it to restore access; active sanctions must be revoked first."}
            </p>
          )}
        </CollapsibleSection>

        {!account.deletedAt && (
          <section className="admin-section">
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
            <strong>{account.fullName}</strong>? The record remains in sanction
            history.
          </p>
          <div className="admin-confirm__summary">
            <strong>Reason on record</strong>
            {sanctionToRevoke.reason}
          </div>
        </ConfirmDialog>
      )}
      {stateAction && (
        <ConfirmDialog
          title={stateAction === "deactivate" ? "Deactivate account" : "Activate account"}
          confirmLabel={stateAction === "deactivate" ? "Deactivate" : "Activate"}
          isBusy={stateBusy}
          error={stateError}
          onConfirm={() => void confirmStateChange()}
          onClose={() => { if (!stateBusy) { setStateAction(null); setStateError(null); } }}
        >
          {stateAction === "deactivate"
            ? "This ends current sessions. The account and its history remain; an admin can activate it later."
            : "Restore access to this account? Active suspensions and bans must be revoked first."}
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
            Issue a {sanctionType} for <strong>{account.fullName}</strong>?
            Suspensions and bans revoke all active sessions immediately.
          </p>
          <div className="admin-confirm__summary">
            <strong>Reason</strong>
            {sanctionReason.trim()}
          </div>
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
      {editOpen && detail && (
        <StaffEditDialog staff={{ id: detail.id, fullName: detail.fullName,
          contact: detail.contact, gender: detail.gender }}
          onClose={() => setEditOpen(false)}
          onSaved={() => {
            setEditOpen(false);
            setNotice("Staff details saved.");
            void getAccountDetail(account.id).then(setDetail);
            onAccountChanged();
          }} />
      )}
    </>
  );
}

export default AccountDetailsModal;
