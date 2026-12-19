import { useEffect, useState } from "react";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import { getInitials } from "../../../shared/utils/initials";
import { useAuth } from "../../auth/hooks/useAuth";
import { changeAccountState, getAccountDetail } from "../api/admin.api";
import type { AccountDetail, AdministratorEntry } from "../types/admin.types";
import { Skeleton } from "../../../shared/components/Skeleton";
import { formatAdminDate } from "../utils/formatAdminDate";
import CollapsibleSection from "./CollapsibleSection";
import DeleteAccountDialog from "./DeleteAccountDialog";
import ConfirmDialog from "./ConfirmDialog";
import Modal from "./Modal";
import { EmailCell } from "./WorkspaceUI";
import Notice from "./Notice";
import { AccountStateBadge, StatusBadge } from "./StatusBadge";

import "./admin-modal.css";

interface AdministratorAccountModalProps {
  administrator: AdministratorEntry;
  onClose: () => void;
  onDeleted: () => void;
  onChanged: () => void;
}

/**
 * Administrators are outside the shared moderation directory, so they need a
 * separate read-only detail view with the absolute-admin-only deletion action.
 */
function AdministratorAccountModal({
  administrator,
  onClose,
  onDeleted,
  onChanged,
}: AdministratorAccountModalProps) {
  const { user } = useAuth();
  const [detail, setDetail] = useState<AccountDetail | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [stateAction, setStateAction] = useState<"activate" | "deactivate" | null>(null);
  const [stateReason, setStateReason] = useState("");
  const [stateError, setStateError] = useState<string | null>(null);
  const [stateBusy, setStateBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void getAccountDetail(administrator.id).then(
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
  }, [administrator.id]);

  const isSelf = user?.id === administrator.id;
  const canDelete =
    Boolean(user?.isAbsolute) &&
    !isSelf &&
    !administrator.isAbsolute &&
    !administrator.deletedAt;
  const canChangeState = canDelete &&
    (detail?.accountState === "active" || detail?.accountState === "deactivated");

  async function confirmStateChange() {
    if (!stateAction || stateBusy) return;
    if (stateAction === "deactivate" && !stateReason.trim()) {
      setStateError("Enter a reason for deactivation.");
      return;
    }
    setStateBusy(true);
    setStateError(null);
    try {
      await changeAccountState(
        administrator.id,
        stateAction,
        stateAction === "deactivate" ? stateReason.trim() : undefined
      );
      setDetail(await getAccountDetail(administrator.id));
      setStateAction(null);
      setStateReason("");
      onChanged();
    } catch (error) {
      setStateError(getApiError(error).message);
    } finally {
      setStateBusy(false);
    }
  }

  let deletionNote: string | null = null;
  if (administrator.deletedAt) {
    deletionNote =
      "This administrator was soft-deleted. The record is read-only and cannot be restored here.";
  } else if (isSelf) {
    deletionNote = "You cannot delete your own account.";
  } else if (administrator.isAbsolute) {
    deletionNote = "The absolute administrator cannot be deleted.";
  } else if (!user?.isAbsolute) {
    deletionNote =
      "Only the absolute administrator can delete another administrator.";
  }

  return (
    <>
      <Modal
        title={administrator.fullName}
        description={`Administrator account · ${administrator.email}`}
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
            {administrator.profilePhotoUrl || detail?.profilePhotoUrl ? (
              <img
                src={administrator.profilePhotoUrl ?? detail?.profilePhotoUrl ?? ""}
                alt=""
              />
            ) : (
              getInitials(administrator.fullName)
            )}
          </span>
          <div className="admin-detail-head__meta">
            <strong>{administrator.fullName}</strong>
            <EmailCell email={administrator.email} />
          </div>
          <div className="admin-badge-row">
            <StatusBadge tone="info">
              {administrator.isAbsolute ? "Absolute Admin" : "Administrator"}
            </StatusBadge>
            <AccountStateBadge state={detail?.accountState ?? administrator.accountState} />
            {administrator.deletedAt && (
              <StatusBadge tone="danger">Deleted</StatusBadge>
            )}
          </div>
        </div>

        <CollapsibleSection title="Administrator profile" defaultOpen>
          <div className="admin-detail-grid">
            <div className="admin-detail">
              <span className="admin-detail__label">Role</span>
              <span className="admin-detail__value">Administrator</span>
            </div>
            <div className="admin-detail">
              <span className="admin-detail__label">Account state</span>
              <span className="admin-detail__value">
                <div className="admin-badge-row">
                  <AccountStateBadge state={detail?.accountState ?? administrator.accountState} />
                  {administrator.isAbsolute && (
                    <StatusBadge tone="info">Absolute</StatusBadge>
                  )}
                  {administrator.deletedAt && (
                    <StatusBadge tone="danger">Deleted</StatusBadge>
                  )}
                </div>
              </span>
            </div>
            <div className="admin-detail">
              <span className="admin-detail__label">Created</span>
              <span className="admin-detail__value">
                {formatAdminDate(administrator.createdAt)}
              </span>
            </div>
            <div className="admin-detail">
              <span className="admin-detail__label">Created by admin</span>
              <span className="admin-detail__value">
                {administrator.createdByAdminId
                  ? administrator.createdByName ?? `#${administrator.createdByAdminId}`
                  : "Seed / initial account"}
              </span>
            </div>
          </div>

          {detailError && (
            <Notice tone="error" title="Couldn't load administrator details">
              {detailError}
            </Notice>
          )}
          {!detail && !detailError && (
            <div className="admin-detail-grid admin-detail-skeleton" role="status" aria-label="Loading administrator details">
              {[0, 1, 2, 3].map((index) => (
                <div className="admin-detail" key={index} aria-hidden="true">
                  <Skeleton width={72} height={10} radius={999} />
                  <Skeleton width="68%" height={14} radius={6} />
                </div>
              ))}
            </div>
          )}
          {detail && (
            <div className="admin-detail-grid" style={{ marginTop: 10 }}>
              <div className="admin-detail">
                <span className="admin-detail__label">Email verified</span>
                <span className="admin-detail__value">
                  {detail.emailVerifiedAt ? "Yes" : "No"}
                </span>
              </div>
              <div className="admin-detail">
                <span className="admin-detail__label">Contact</span>
                <span className="admin-detail__value">{detail.contact}</span>
              </div>
              <div className="admin-detail">
                <span className="admin-detail__label">Gender</span>
                <span className="admin-detail__value">{detail.gender}</span>
              </div>
              {detail.deletedAt && (
                <>
                  <div className="admin-detail">
                    <span className="admin-detail__label">Deleted</span>
                    <span className="admin-detail__value">
                      {formatAdminDate(detail.deletedAt)}
                    </span>
                  </div>
                  <div className="admin-detail">
                    <span className="admin-detail__label">Deleted by admin</span>
                    <span className="admin-detail__value">
                      {detail.deletedByAdminId
                        ? detail.deletedByName ?? `#${detail.deletedByAdminId}`
                        : "Unknown"}
                    </span>
                  </div>
                </>
              )}
            </div>
          )}
        </CollapsibleSection>

        {canChangeState && (
          <section className="admin-section admin-section--lavender">
            <span className="admin-section__eyebrow">Lifecycle</span>
            <h3>Account access</h3>
            {detail?.deactivationReason && (
              <p className="admin-muted">
                Last manual deactivation: {detail.deactivationReason}
                {detail.deactivatedByAdminId
                  ? ` — by ${detail.deactivatedByName ?? `#${detail.deactivatedByAdminId}`}`
                  : ""}
              </p>
            )}
            <p className="admin-muted">Deactivation ends sessions but can be reversed. It does not delete this administrator.</p>
            <button type="button" className="admin-button"
              onClick={() => setStateAction(detail?.accountState === "active" ? "deactivate" : "activate")}>
              {detail?.accountState === "active" ? "Deactivate administrator" : "Activate administrator"}
            </button>
          </section>
        )}

        {canDelete && (
          <section className="admin-section admin-section--danger">
            <span className="admin-section__eyebrow">Irreversible</span>
            <h3>Danger zone</h3>
            <p className="admin-muted">
              Soft-deleting this administrator keeps the audit record but ends
              their sessions and requires the separate owner deletion password.
              It cannot be undone here.
            </p>
            <button
              type="button"
              className="admin-button admin-button--danger"
              onClick={() => setDeleteOpen(true)}
            >
              Delete administrator
            </button>
          </section>
        )}

        {deletionNote && <p className="admin-muted">{deletionNote}</p>}
      </Modal>

      {deleteOpen && (
        <DeleteAccountDialog
          accountId={administrator.id}
          accountName={administrator.fullName}
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => {
            setDeleteOpen(false);
            onClose();
            onDeleted();
          }}
        />
      )}
      {stateAction && (
        <ConfirmDialog title={`${stateAction === "deactivate" ? "Deactivate" : "Activate"} administrator`}
          confirmLabel={stateAction === "deactivate" ? "Deactivate" : "Activate"}
          isBusy={stateBusy} error={stateError} onConfirm={() => void confirmStateChange()}
          onClose={() => { if (!stateBusy) setStateAction(null); }}>
          {stateAction === "deactivate"
            ? "End this administrator's sessions without deleting their account?"
            : "Restore this administrator's access? Active sanctions must be revoked first."}
          {stateAction === "deactivate" && <label className="admin-field">
            Reason (required)
            <textarea value={stateReason} maxLength={1000} required
              onChange={(event) => setStateReason(event.target.value)} />
          </label>}
        </ConfirmDialog>
      )}
    </>
  );
}

export default AdministratorAccountModal;
