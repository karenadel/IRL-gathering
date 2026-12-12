import { getInitials } from "../../../shared/utils/initials";
import type { AdministratorEntry } from "../types/admin.types";
import { formatAdminDate } from "../utils/formatAdminDate";
import Modal from "./Modal";
import Notice from "./Notice";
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
      description={`Administrator · #${administrator.id}`}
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
          {getInitials(administrator.fullName)}
        </span>
        <div className="admin-detail-head__meta">
          <strong>{administrator.fullName}</strong>
          <span>{administrator.email}</span>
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
            <dd>{administrator.email}</dd>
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
                ? `#${administrator.createdByAdminId}`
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

        <Notice tone="warning" title="Staff removal is not connected yet">
          Removing staff access, deactivating an account and deleting a staff
          account all need dedicated backend routes. The controls below are a
          layout preview only.
        </Notice>

        <div className="admin-preview-actions">
          <button
            type="button"
            className="admin-button admin-button--danger"
            disabled
            title="Removing staff access requires a backend endpoint."
          >
            Remove staff access
          </button>
          <button
            type="button"
            className="admin-button"
            disabled
            title="Deactivating an account requires a backend endpoint."
          >
            Deactivate account
          </button>
        </div>

        <p className="admin-preview-note">
          The backend must guard against removing the last active administrator,
          self-removal and deleting accounts that still own platform records.
        </p>
      </section>
    </Modal>
  );
}

export default StaffAccessModal;
