import { useState } from "react";

import Modal from "./Modal";
import Notice from "./Notice";

import "./admin-workflows.css";

interface BadgeFormModalProps {
  onClose: () => void;
}

function BadgeFormModal({ onClose }: BadgeFormModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  return (
    <Modal
      title="Create badge"
      description="Add a badge that quests can award."
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button type="button" className="admin-button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="admin-button admin-button--primary"
            disabled
            title="Badge creation requires a backend endpoint."
          >
            Create badge
          </button>
        </>
      }
    >
      <div className="admin-preview-ribbon">
        <span className="admin-preview-badge">Create flow preview</span>
      </div>

      <Notice tone="info" title="Badge endpoints are not implemented">
        The schema stores a badge name, description and image URL, but no route
        creates or edits badges. Image upload is not available; the layout keeps
        a URL field until the backend decides how badge artwork is stored.
      </Notice>

      <div className="admin-modal-form">
        <label className="admin-field" htmlFor="badge-name">
          <span>Badge name</span>
          <input
            id="badge-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Trailblazer"
            maxLength={100}
          />
          <span className="admin-field__hint">{name.length}/100 characters</span>
        </label>

        <label className="admin-field" htmlFor="badge-description">
          <span>Description (optional)</span>
          <textarea
            id="badge-description"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={500}
            placeholder="What does this badge celebrate?"
          />
        </label>

        <label className="admin-field" htmlFor="badge-image">
          <span>Image URL (optional)</span>
          <input
            id="badge-image"
            type="url"
            value={imageUrl}
            onChange={(event) => setImageUrl(event.target.value)}
            placeholder="https://…"
            maxLength={2048}
          />
          <span className="admin-field__hint">
            Upload and validation rules are still open with the backend.
          </span>
        </label>
      </div>

      <section className="admin-preview-card admin-preview-card--lavender">
        <span className="admin-preview-card__eyebrow">Badge preview</span>
        <h3>{name.trim() || "New badge"}</h3>
        <dl className="admin-preview-facts">
          <div className="admin-preview-fact">
            <dt>Description</dt>
            <dd>{description.trim() || "No description yet"}</dd>
          </div>
          <div className="admin-preview-fact">
            <dt>Artwork</dt>
            <dd>{imageUrl.trim() ? "Image URL set" : "Placeholder artwork"}</dd>
          </div>
          <div className="admin-preview-fact">
            <dt>Quests</dt>
            <dd>Attach after creation</dd>
          </div>
        </dl>
      </section>

      <Notice tone="warning" title="Image handling is still open">
        Badge artwork may need a real upload endpoint, size limits and image
        types. Do not treat the URL field as the final contract.
      </Notice>
    </Modal>
  );
}

export default BadgeFormModal;
