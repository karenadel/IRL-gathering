import { useState } from "react";

import Modal from "./Modal";
import Notice from "./Notice";

import "./admin-workflows.css";

interface OfficialInterestModalProps {
  onClose: () => void;
}

function OfficialInterestModal({ onClose }: OfficialInterestModalProps) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");

  return (
    <Modal
      title="Add official interest"
      description="Create a catalog interest available to every student."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="admin-button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="admin-button admin-button--primary"
            disabled
            title="Creating an official interest requires a backend endpoint."
          >
            Add official interest
          </button>
        </>
      }
    >
      <div className="admin-preview-ribbon">
        <span className="admin-preview-badge">Create flow preview</span>
      </div>

      <Notice tone="info" title="Create endpoint is not implemented">
        The proposed contract is <code>POST /api/admin/interests</code> with a
        name and optional category. The submit button stays disabled until that
        route, its Swagger entry and duplicate handling are verified.
      </Notice>

      <div className="admin-modal-form">
        <label className="admin-field" htmlFor="official-interest-name">
          <span>Interest name</span>
          <input
            id="official-interest-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Board Games"
            maxLength={100}
            required
          />
          <span className="admin-field__hint">
            {name.length}/100 characters. Names are matched ignoring case and
            outer spaces.
          </span>
        </label>

        <label className="admin-field" htmlFor="official-interest-category">
          <span>Category (optional)</span>
          <input
            id="official-interest-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            placeholder="Social"
            maxLength={100}
          />
          <span className="admin-field__hint">
            {category.length}/100 characters
          </span>
        </label>
      </div>

      <section className="admin-preview-card admin-preview-card--lavender">
        <span className="admin-preview-card__eyebrow">Catalog preview</span>
        <h3>{name.trim() || "New official interest"}</h3>
        <dl className="admin-preview-facts">
          <div className="admin-preview-fact">
            <dt>Source</dt>
            <dd>Official</dd>
          </div>
          <div className="admin-preview-fact">
            <dt>Category</dt>
            <dd>{category.trim() || "Uncategorized"}</dd>
          </div>
          <div className="admin-preview-fact">
            <dt>Available to</dt>
            <dd>Students and admins</dd>
          </div>
        </dl>
      </section>

      <Notice tone="warning" title="Duplicate rule">
        The backend must return <code>409 INTEREST_ALREADY_EXISTS</code> when the
        same name already exists as either an official or custom interest. A
        student&apos;s custom interest must never be silently converted.
      </Notice>
    </Modal>
  );
}

export default OfficialInterestModal;
