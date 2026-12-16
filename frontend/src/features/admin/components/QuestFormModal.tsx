import { useState } from "react";
import { Compass } from "lucide-react";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import {
  createAdminQuest,
  updateAdminQuest,
  type AdminBadge,
  type AdminQuest,
  type QuestType,
} from "../../quests/api/quests.api";
import Modal from "./Modal";
import Notice from "./Notice";

import "./admin-workflows.css";

interface QuestFormModalProps {
  badges: AdminBadge[];
  quest?: AdminQuest;
  onClose: () => void;
  onCreated: () => void;
}

const QUEST_TYPES: { value: QuestType; label: string }[] = [
  { value: "outings_attended", label: "Attend completed outings" },
  { value: "outings_hosted", label: "Host completed outings" },
  { value: "reviews_written", label: "Write outing reviews" },
  { value: "memories_shared", label: "Share Memories" },
  { value: "comments_written", label: "Comment on Memories" },
  { value: "interests_explored", label: "Attend distinct outing interests" },
];

function localDateTime(offsetDays = 0): string {
  const date = new Date(Date.now() + offsetDays * 86_400_000);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function toLocalInput(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function QuestFormModal({ badges, quest, onClose, onCreated }: QuestFormModalProps) {
  const isEdit = Boolean(quest);
  const rewardsLocked = (quest?.completionCount ?? 0) > 0;
  const [name, setName] = useState(quest?.name ?? "");
  const [description, setDescription] = useState(quest?.description ?? "");
  const [type, setType] = useState<QuestType>(quest?.questType ?? "outings_attended");
  const [targetValue, setTargetValue] = useState(String(quest?.targetValue ?? 1));
  const [rewardPoints, setRewardPoints] = useState(String(quest?.rewardPoints ?? 50));
  const [startAt, setStartAt] = useState(() =>
    quest ? toLocalInput(quest.startAt) : localDateTime()
  );
  const [endAt, setEndAt] = useState(() =>
    quest ? toLocalInput(quest.endAt) : localDateTime(30)
  );
  const [badgeId, setBadgeId] = useState(quest?.badge?.id ?? "");
  const [enabled, setEnabled] = useState(quest?.isEnabled ?? true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setError(null);
    const target = Number(targetValue);
    const reward = Number(rewardPoints);
    if (!name.trim()) return setError("Quest name is required.");
    if (!Number.isInteger(target) || target < 1) return setError("Target must be a whole number of at least 1.");
    if (!Number.isInteger(reward) || reward < 0) return setError("Reward points must be zero or more.");
    if (!startAt || !endAt || new Date(endAt) <= new Date(startAt)) {
      return setError("End time must be after the start time.");
    }

    setSaving(true);
    try {
      if (quest) {
        await updateAdminQuest(quest.id, {
          name: name.trim(),
          description: description.trim() || null,
          ...(rewardsLocked
            ? {}
            : {
                questType: type,
                targetValue: target,
                rewardPoints: reward,
                badgeId: badgeId ? Number(badgeId) : null,
              }),
          startAt: new Date(startAt).toISOString(),
          endAt: new Date(endAt).toISOString(),
          isEnabled: enabled,
        });
      } else {
        await createAdminQuest({
          questName: name.trim(),
          ...(description.trim() ? { description: description.trim() } : {}),
          questType: type,
          targetValue: target,
          rewardPoints: reward,
          startAt: new Date(startAt).toISOString(),
          endAt: new Date(endAt).toISOString(),
          isEnabled: enabled,
          ...(badgeId ? { badgeId: Number(badgeId) } : {}),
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
      title={isEdit ? `Edit ${quest?.name}` : "Create quest"}
      description={
        isEdit
          ? rewardsLocked
            ? "Completed quests keep their type, target, reward and badge. You can still edit the name, dates and availability."
            : "Update this quest's definition and rewards."
          : "Define the eligible action, target and reward."
      }
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button type="button" className="admin-button" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button
            type="button"
            className="admin-button admin-button--primary"
            onClick={() => void submit()}
            disabled={saving}
          >
            {saving ? "Saving…" : isEdit ? "Save changes" : "Create quest"}
          </button>
        </>
      }
    >
      {error && (
        <Notice tone="error" title={isEdit ? "Couldn't update quest" : "Couldn't create quest"}>
          {error}
        </Notice>
      )}

      <div className="admin-modal-card">
        <div className="admin-modal-card__head">
          <span className="admin-modal-card__icon" aria-hidden="true">
            <Compass size={18} />
          </span>
          <div>
            <h3>Quest setup</h3>
            <p>Configure the challenge activity, targets, and active dates.</p>
          </div>
        </div>

        <div className="admin-modal-form">
          <label className="admin-field" htmlFor="quest-name">
            <span>Quest name</span>
            <input id="quest-name" value={name} onChange={(event) => setName(event.target.value)}
              placeholder="Weekend explorer" maxLength={150} />
            <span className="admin-field__hint">{name.length}/150 characters</span>
          </label>

          <label className="admin-field" htmlFor="quest-description">
            <span>Description (optional)</span>
            <textarea id="quest-description" rows={3} value={description}
              onChange={(event) => setDescription(event.target.value)} maxLength={4000}
              placeholder="What should the student do?" />
          </label>

          <label className="admin-field" htmlFor="quest-type">
            <span>Quest type</span>
            <select id="quest-type" value={type} disabled={rewardsLocked}
              onChange={(event) => setType(event.target.value as QuestType)}>
              {QUEST_TYPES.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>

          <div className="admin-modal-form__grid">
            <label className="admin-field" htmlFor="quest-target">
              <span>Target value</span>
              <input id="quest-target" type="number" min={1} max={1000} value={targetValue} disabled={rewardsLocked}
                onChange={(event) => setTargetValue(event.target.value)} />
              <span className="admin-field__hint">Activities inside the quest dates; exploration counts distinct interests.</span>
            </label>

            <label className="admin-field" htmlFor="quest-reward">
              <span>Reward points</span>
              <input id="quest-reward" type="number" min={0} max={10000} value={rewardPoints} disabled={rewardsLocked}
                onChange={(event) => setRewardPoints(event.target.value)} />
            </label>
          </div>

          <div className="admin-modal-form__grid">
            <label className="admin-field" htmlFor="quest-start">
              <span>Starts</span>
              <input id="quest-start" type="datetime-local" value={startAt}
                onChange={(event) => setStartAt(event.target.value)} />
            </label>

            <label className="admin-field" htmlFor="quest-end">
              <span>Ends</span>
              <input id="quest-end" type="datetime-local" value={endAt}
                onChange={(event) => setEndAt(event.target.value)} />
            </label>
          </div>

          <label className="admin-field" htmlFor="quest-badge">
            <span>Badge (optional)</span>
            <select id="quest-badge" value={badgeId} disabled={rewardsLocked} onChange={(event) => setBadgeId(event.target.value)}>
              <option value="">No badge</option>
              {badges.map((badge) => (
                <option key={badge.id} value={badge.id}>{badge.name}</option>
              ))}
            </select>
            <span className="admin-field__hint">
              {rewardsLocked
                ? "Locked because at least one student has completed this quest."
                : "The badge is earned when the quest is completed."}
            </span>
          </label>

          <label className="admin-field admin-field--check">
            <input type="checkbox" checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)} />
            Quest is enabled
          </label>
        </div>
      </div>

      <section className="admin-preview-card admin-preview-card--cream">
        <span className="admin-preview-card__eyebrow">Quest preview</span>
        <h3>{name.trim() || "New quest"}</h3>
        <dl className="admin-preview-facts">
          <div className="admin-preview-fact">
            <dt>Type</dt>
            <dd>{QUEST_TYPES.find((option) => option.value === type)?.label}</dd>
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
            <dt>State</dt>
            <dd>{enabled ? "Enabled" : "Paused"}</dd>
          </div>
        </dl>
      </section>
    </Modal>
  );
}

export default QuestFormModal;
