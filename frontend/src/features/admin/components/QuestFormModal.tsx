import { useState } from "react";

import Modal from "./Modal";
import Notice from "./Notice";

import "./admin-workflows.css";

interface QuestFormModalProps {
  onClose: () => void;
}

const QUEST_TYPES = [
  { value: "outing_join", label: "Join an outing" },
  { value: "outing_complete", label: "Complete an outing" },
  { value: "announcement_save", label: "Save an announcement" },
  { value: "memory_post", label: "Share a memory" },
  { value: "custom", label: "Custom quest" },
] as const;

function QuestFormModal({ onClose }: QuestFormModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<string>("outing_join");
  const [targetValue, setTargetValue] = useState("1");
  const [rewardPoints, setRewardPoints] = useState("50");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [enabled, setEnabled] = useState(true);

  return (
    <Modal
      title="Create quest"
      description="Draft the quest that will appear in the admin quest catalog."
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
            title="Quest creation requires a backend endpoint."
          >
            Create quest
          </button>
        </>
      }
    >
      <div className="admin-preview-ribbon">
        <span className="admin-preview-badge">Create flow preview</span>
      </div>

      <Notice tone="info" title="Quest endpoints are not implemented">
        The schema has <code>Quest</code> and <code>QuestCompletion</code> tables
        but no routes. Organization-sponsored rewards also need a schema link
        between a quest and an organization; today quests only record the
        administrator who created them.
      </Notice>

      <div className="admin-modal-form">
        <label className="admin-field" htmlFor="quest-name">
          <span>Quest name</span>
          <input
            id="quest-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Weekend explorer"
            maxLength={150}
          />
          <span className="admin-field__hint">{name.length}/150 characters</span>
        </label>

        <label className="admin-field" htmlFor="quest-description">
          <span>Description (optional)</span>
          <textarea
            id="quest-description"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={1000}
            placeholder="What should the student do?"
          />
        </label>

        <label className="admin-field" htmlFor="quest-type">
          <span>Quest type</span>
          <select
            id="quest-type"
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            {QUEST_TYPES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="admin-field" htmlFor="quest-target">
          <span>Target value</span>
          <input
            id="quest-target"
            type="number"
            min={1}
            value={targetValue}
            onChange={(event) => setTargetValue(event.target.value)}
          />
          <span className="admin-field__hint">
            How many times the action must happen.
          </span>
        </label>

        <label className="admin-field" htmlFor="quest-reward">
          <span>Reward points</span>
          <input
            id="quest-reward"
            type="number"
            min={0}
            value={rewardPoints}
            onChange={(event) => setRewardPoints(event.target.value)}
          />
        </label>

        <label className="admin-field" htmlFor="quest-start">
          <span>Starts</span>
          <input
            id="quest-start"
            type="datetime-local"
            value={startAt}
            onChange={(event) => setStartAt(event.target.value)}
          />
        </label>

        <label className="admin-field" htmlFor="quest-end">
          <span>Ends</span>
          <input
            id="quest-end"
            type="datetime-local"
            value={endAt}
            onChange={(event) => setEndAt(event.target.value)}
          />
        </label>

        <label className="admin-field" htmlFor="quest-badge">
          <span>Badge (optional)</span>
          <select id="quest-badge" disabled defaultValue="">
            <option value="">No badge catalog available</option>
          </select>
          <span className="admin-field__hint">
            Badge selection unlocks with the badge list endpoint.
          </span>
        </label>

        <label className="admin-field admin-field--check">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => setEnabled(event.target.checked)}
          />
          Quest is enabled
        </label>
      </div>

      <section className="admin-preview-card admin-preview-card--cream">
        <span className="admin-preview-card__eyebrow">Quest preview</span>
        <h3>{name.trim() || "New quest"}</h3>
        <dl className="admin-preview-facts">
          <div className="admin-preview-fact">
            <dt>Type</dt>
            <dd>
              {QUEST_TYPES.find((option) => option.value === type)?.label ??
                "Custom quest"}
            </dd>
          </div>
          <div className="admin-preview-fact">
            <dt>Target</dt>
            <dd>{targetValue || "—"}</dd>
          </div>
          <div className="admin-preview-fact">
            <dt>Reward</dt>
            <dd>{rewardPoints || "—"} points</dd>
          </div>
          <div className="admin-preview-fact">
            <dt>Availability</dt>
            <dd>
              {startAt && endAt
                ? `${startAt} → ${endAt}`
                : "Choose a window"}
            </dd>
          </div>
          <div className="admin-preview-fact">
            <dt>State</dt>
            <dd>{enabled ? "Enabled" : "Paused"}</dd>
          </div>
        </dl>
      </section>

      <p className="admin-preview-note">
        Organization-sponsored quests need an organization reference, reward
        ownership and approval rules before the UI can offer them safely.
      </p>
    </Modal>
  );
}

export default QuestFormModal;
