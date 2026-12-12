import Modal from "./Modal";
import Notice from "./Notice";

import "./admin-workflows.css";

type ModerationKind = "venue" | "announcement" | "outing";

interface ModerationActionModalProps {
  kind: ModerationKind;
  onClose: () => void;
}

const KIND_LABELS: Record<ModerationKind, string> = {
  venue: "Venue",
  announcement: "Announcement",
  outing: "Outing",
};

function ModerationActionModal({
  kind,
  onClose,
}: ModerationActionModalProps) {
  const label = KIND_LABELS[kind];

  return (
    <Modal
      title={`${label} moderation`}
      description="Action layout preview · no record loaded"
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button type="button" className="admin-button" onClick={onClose}>
            Close preview
          </button>
          <button
            type="button"
            className="admin-button admin-button--danger"
            disabled
            title="Moderation actions require a backend endpoint."
          >
            Remove {label.toLowerCase()}
          </button>
        </>
      }
    >
      <div className="admin-preview-ribbon">
        <span className="admin-preview-badge">Action flow preview</span>
      </div>

      <Notice tone="info" title="No moderation record is loaded">
        The list and action endpoints for {label.toLowerCase()}s are not exposed
        to moderators yet. This panel shows where the selected record, report
        links and audit reason will go.
      </Notice>

      <div className="admin-preview-grid">
        <section className="admin-preview-card">
          <span className="admin-preview-card__eyebrow">Selected record</span>
          <h3>Nothing selected</h3>
          <div className="admin-preview-empty">
            The {label.toLowerCase()} summary appears here after the list
            endpoint is connected.
          </div>
        </section>

        <section className="admin-preview-card admin-preview-card--lavender">
          <span className="admin-preview-card__eyebrow">Context</span>
          <h3>What staff will see</h3>
          <dl className="admin-preview-facts">
            <div className="admin-preview-fact">
              <dt>Owner / host</dt>
              <dd>—</dd>
            </div>
            <div className="admin-preview-fact">
              <dt>Reports</dt>
              <dd>—</dd>
            </div>
            <div className="admin-preview-fact">
              <dt>Current state</dt>
              <dd>—</dd>
            </div>
            <div className="admin-preview-fact">
              <dt>Previous actions</dt>
              <dd>—</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="admin-preview-card admin-preview-card--cream admin-preview-card--spaced">
        <span className="admin-preview-card__eyebrow">Remove or restore</span>
        <h3>Auditable action</h3>

        <div className="admin-modal-form">
          <label className="admin-field">
            <span>Reason (required)</span>
            <textarea
              rows={3}
              disabled
              placeholder="Explain the decision for the audit trail."
            />
          </label>

          <label className="admin-field">
            <span>Linked report (optional)</span>
            <select disabled defaultValue="">
              <option value="">No report selected</option>
            </select>
          </label>
        </div>

        <div className="admin-preview-actions">
          <button
            type="button"
            className="admin-button admin-button--danger"
            disabled
          >
            Remove
          </button>
          <button type="button" className="admin-button" disabled>
            Restore
          </button>
        </div>

        <p className="admin-preview-note">
          Removal should be reversible or auditable according to the agreed
          product rule. The frontend does not invent that rule.
        </p>
      </section>
    </Modal>
  );
}

export default ModerationActionModal;
