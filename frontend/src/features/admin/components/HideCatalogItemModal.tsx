import Modal from "./Modal";
import Notice from "./Notice";

import "./admin-workflows.css";

type CatalogKind = "interest" | "venue";

interface HideCatalogItemModalProps {
  kind: CatalogKind;
  name: string;
  detail?: string | null;
  onClose: () => void;
}

function HideCatalogItemModal({
  kind,
  name,
  detail,
  onClose,
}: HideCatalogItemModalProps) {
  const label = kind === "interest" ? "interest" : "venue";

  return (
    <Modal
      title={`Hide ${label}`}
      description={name}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="admin-button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="admin-button admin-button--danger"
            disabled
            title={`Hiding a ${label} requires a backend endpoint.`}
          >
            Hide {label}
          </button>
        </>
      }
    >
      <div className="admin-preview-ribbon">
        <span className="admin-preview-badge">Hide flow preview</span>
      </div>

      <Notice tone="warning" title="Hide is not delete">
        Hiding removes the {label} from new selections but keeps every existing
        reference. Historical outings, interests and selections still display
        the stored name. There is no undo action in this preview.
      </Notice>

      <section className="admin-preview-card">
        <span className="admin-preview-card__eyebrow">Catalog record</span>
        <h3>{name}</h3>
        <dl className="admin-preview-facts">
          <div className="admin-preview-fact">
            <dt>Type</dt>
            <dd>{kind === "interest" ? "Interest" : "Venue"}</dd>
          </div>
          {detail && (
            <div className="admin-preview-fact">
              <dt>Details</dt>
              <dd>{detail}</dd>
            </div>
          )}
          <div className="admin-preview-fact">
            <dt>Effect</dt>
            <dd>Hidden from new selections</dd>
          </div>
          <div className="admin-preview-fact">
            <dt>Existing references</dt>
            <dd>Kept</dd>
          </div>
        </dl>
      </section>

      <Notice tone="info" title="Backend support required">
        The backend does not expose a hide or availability endpoint yet. The
        confirmation is a layout preview and will not change any record.
      </Notice>
    </Modal>
  );
}

export default HideCatalogItemModal;
