import Modal from "./Modal";
import Notice from "./Notice";

import "./admin-workflows.css";

interface ReportReviewModalProps {
  role: "administrator" | "moderator";
  onClose: () => void;
}

function ReportReviewModal({ role, onClose }: ReportReviewModalProps) {
  return (
    <Modal
      title="Report review"
      description={
        <>
          Report layout preview · <span>no report data loaded</span>
        </>
      }
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button type="button" className="admin-button" onClick={onClose}>
            Close preview
          </button>
          <button
            type="button"
            className="admin-button admin-button--primary"
            disabled
            title="Report decisions require a backend endpoint."
          >
            Record decision
          </button>
        </>
      }
    >
      <Notice tone="info" title="UI preview — not connected">
        This is the review layout that will open from a report. Report content,
        decisions and linked sanctions stay disabled until the backend exposes
        report routes.
      </Notice>

      <div className="admin-preview-grid">
        <section className="admin-preview-card">
          <span className="admin-preview-card__eyebrow">Report summary</span>
          <h3>Queue record</h3>
          <dl className="admin-preview-facts">
            <div className="admin-preview-fact">
              <dt>Report</dt>
              <dd>#—</dd>
            </div>
            <div className="admin-preview-fact">
              <dt>Submitted</dt>
              <dd>—</dd>
            </div>
            <div className="admin-preview-fact">
              <dt>Severity</dt>
              <dd>—</dd>
            </div>
            <div className="admin-preview-fact">
              <dt>Status</dt>
              <dd>Open</dd>
            </div>
          </dl>
        </section>

        <section className="admin-preview-card admin-preview-card--lavender">
          <span className="admin-preview-card__eyebrow">Parties</span>
          <h3>Who is involved</h3>
          <dl className="admin-preview-facts">
            <div className="admin-preview-fact">
              <dt>Reporter</dt>
              <dd>—</dd>
            </div>
            <div className="admin-preview-fact">
              <dt>Reported account</dt>
              <dd>—</dd>
            </div>
            <div className="admin-preview-fact">
              <dt>Account state</dt>
              <dd>—</dd>
            </div>
            <div className="admin-preview-fact">
              <dt>Linked sanctions</dt>
              <dd>—</dd>
            </div>
          </dl>
        </section>

        <section className="admin-preview-card admin-preview-card--cream">
          <span className="admin-preview-card__eyebrow">Report reason</span>
          <h3>What was reported</h3>
          <div className="admin-preview-empty">
            The student&apos;s report reason will appear here once the queue is
            connected.
          </div>
        </section>
      </div>

      <div className="admin-preview-card admin-preview-card--spaced">
        <span className="admin-preview-card__eyebrow">Decision</span>
        <h3>{role === "administrator" ? "Resolve and act" : "Review and act"}</h3>

        <div className="admin-modal-form">
          <label className="admin-field">
            <span>Decision</span>
            <select disabled defaultValue="">
              <option value="">Choose a decision</option>
              <option value="no-action">No action</option>
              <option value="warning">Issue a warning</option>
              <option value="suspension">Suspend the account</option>
              <option value="ban">Ban the account</option>
              {role === "administrator" && (
                <option value="remove-content">Remove reported content</option>
              )}
            </select>
          </label>

          <label className="admin-field">
            <span>Decision reason</span>
            <textarea
              rows={3}
              disabled
              placeholder="The reason recorded for the decision."
            />
          </label>

          <label className="admin-field">
            <span>Link an account sanction</span>
            <select disabled defaultValue="">
              <option value="">No linked sanction</option>
              <option value="warning">Warning</option>
              <option value="suspension">Suspension</option>
              <option value="ban">Ban</option>
            </select>
          </label>
        </div>

        <p className="admin-preview-note">
          Moderators can issue account sanctions through the account directory
          today. Linking a sanction to a report, recording a decision and
          resolving the report all require the report API.
        </p>
      </div>
    </Modal>
  );
}

export default ReportReviewModal;
