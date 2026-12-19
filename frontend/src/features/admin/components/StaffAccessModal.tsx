import { getInitials } from "../../../shared/utils/initials";
import type { AdministratorEntry } from "../types/admin.types";
import { formatAdminDate } from "../utils/formatAdminDate";
import Modal from "./Modal";
import { EmailCell } from "./WorkspaceUI";
import { AccountStateBadge } from "./StatusBadge";

import "./admin-workflows.css";

interface StaffAccessModalProps {
  administrator: AdministratorEntry;
  onClose: () => void;
}

function StaffAccessModal({
  administrator,
  onClose,
}: StaffAccessModalProps) {
  return (
    <Modal
      title={administrator.fullName}
      description="Administrator account"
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
          {administrator.profilePhotoUrl ? (
            <img src={administrator.profilePhotoUrl} alt="" />
          ) : (
            getInitials(administrator.fullName)
          )}
        </span>
        <div className="admin-detail-head__meta">
          <strong>{administrator.fullName}</strong>
          <EmailCell email={administrator.email} />
        </div>
        <div className="admin-badge-row">
          <AccountStateBadge state={administrator.accountState} />
        </div>
      </div>

      <section className="admin-preview-card">
        <span className="admin-preview-card__eyebrow">Profile facts</span>
        <h3>Administrator record</h3>
        <dl className="admin-preview-facts">
          <div className="admin-preview-fact">
            <dt>Email</dt>
            <dd><EmailCell email={administrator.email} /></dd>
          </div>
          <div className="admin-preview-fact">
            <dt>Account state</dt>
            <dd>{administrator.accountState}</dd>
          </div>
          <div className="admin-preview-fact">
            <dt>Created</dt>
            <dd>{formatAdminDate(administrator.createdAt)}</dd>
          </div>
          <div className="admin-preview-fact">
            <dt>Created by admin</dt>
            <dd>
              {administrator.createdByAdminId
                ? administrator.createdByName ?? `#${administrator.createdByAdminId}`
                : "Primary administrator"}
            </dd>
          </div>
        </dl>
      </section>

      <section
        className="admin-preview-card admin-preview-card--cream admin-preview-card--spaced"
      >
        <span className="admin-preview-card__eyebrow">Account actions</span>
        <h3>Dismiss or deactivate</h3>

        <div className="admin-preview-actions">
          <button
            type="button"
            className="admin-button admin-button--danger"
            disabled
            title="Use Staff management for account lifecycle actions."
          >
            Remove staff access
          </button>
          <button
            type="button"
            className="admin-button"
            disabled
            title="Use Staff management or Account management for deactivation."
          >
            Deactivate account
          </button>
        </div>
      </section>
    </Modal>
  );
}

export default StaffAccessModal;
