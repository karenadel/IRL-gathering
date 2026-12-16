import Modal from "./Modal";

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
    </Modal>
  );
}

export default HideCatalogItemModal;
