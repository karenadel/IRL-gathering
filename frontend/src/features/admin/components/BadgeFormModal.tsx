import { useState } from "react";
import { Award } from "lucide-react";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import {
  createAdminBadge,
  updateAdminBadge,
  type AdminBadge,
} from "../../quests/api/quests.api";
import Modal from "./Modal";
import Notice from "./Notice";

import "./admin-workflows.css";

interface BadgeFormModalProps {
  badge?: AdminBadge;
  onClose: () => void;
  onCreated: () => void;
}

function BadgeFormModal({ badge, onClose, onCreated }: BadgeFormModalProps) {
  const isEdit = Boolean(badge);
  const [name, setName] = useState(badge?.name ?? "");
  const [description, setDescription] = useState(badge?.description ?? "");
  const [imageUrl, setImageUrl] = useState(badge?.imageUrl ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setError(null);
    if (!name.trim()) return setError("Badge name is required.");
    if (imageUrl.trim() && !/^https:\/\//i.test(imageUrl.trim())) {
      return setError("Badge image URL must use HTTPS.");
    }
    setSaving(true);
    try {
      if (badge) {
        await updateAdminBadge(badge.id, {
          name: name.trim(),
          description: description.trim() || null,
          imageUrl: imageUrl.trim() || null,
        });
      } else {
        await createAdminBadge({
          badgeName: name.trim(),
          ...(description.trim() ? { description: description.trim() } : {}),
          ...(imageUrl.trim() ? { badgeImageUrl: imageUrl.trim() } : {}),
        });
      }
      onCreated();
    } catch (caught) {
      setError(getApiError(caught).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={isEdit ? `Edit ${badge?.name}` : "Create badge"}
      description={isEdit ? "Update this badge's details." : "Add a badge that a quest can award."}
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button type="button" className="admin-button" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="button" className="admin-button admin-button--primary"
            onClick={() => void submit()} disabled={saving}>
            {saving ? "Saving…" : isEdit ? "Save changes" : "Create badge"}
          </button>
        </>
      }
    >
      {error && (
        <Notice tone="error" title={isEdit ? "Couldn't update badge" : "Couldn't create badge"}>
          {error}
        </Notice>
      )}

      <div className="admin-modal-card">
        <div className="admin-modal-card__head">
          <span className="admin-modal-card__icon" aria-hidden="true">
            <Award size={18} />
          </span>
          <div>
            <h3>Badge identity</h3>
            <p>Name, description, and optional artwork displayed on student profiles.</p>
          </div>
        </div>

        <div className="admin-modal-form">
          <label className="admin-field" htmlFor="badge-name">
            <span>Badge name</span>
            <input id="badge-name" value={name} onChange={(event) => setName(event.target.value)}
              placeholder="Trailblazer" maxLength={100} />
            <span className="admin-field__hint">{name.length}/100 characters</span>
          </label>

          <label className="admin-field" htmlFor="badge-description">
            <span>Description (optional)</span>
            <textarea id="badge-description" rows={3} value={description}
              onChange={(event) => setDescription(event.target.value)} maxLength={2000}
              placeholder="What does this badge celebrate?" />
          </label>

          <label className="admin-field" htmlFor="badge-image">
            <span>Image URL (optional)</span>
            <input id="badge-image" type="url" value={imageUrl}
              onChange={(event) => setImageUrl(event.target.value)}
              placeholder="https://…" maxLength={2048} />
            <span className="admin-field__hint">Must be a direct HTTPS image URL.</span>
          </label>
        </div>
      </div>

      <section className="admin-preview-card admin-preview-card--lavender">
        <span className="admin-preview-card__eyebrow">Badge preview</span>
        <h3>{name.trim() || "New badge"}</h3>
        <p>{description.trim() || "No description yet."}</p>
        <p className="admin-field__hint">
          {imageUrl.trim() ? "Image URL set." : "No artwork yet."}
        </p>
      </section>
    </Modal>
  );
}

export default BadgeFormModal;
