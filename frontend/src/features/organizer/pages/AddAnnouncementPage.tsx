import { useState } from "react";
import { useNavigate } from "react-router-dom";

import AnnouncementForm from "../components/AnnouncementForm";

import {
  createAnnouncement,
  publishAnnouncement,
  updateAnnouncement,
} from "../api/announcements.api";

import type {
  Announcement,
  AnnouncementPayload,
} from "../types/announcement.types";

import { getApiError } from "../../../shared/utils/getErrorMessage";

import "./AnnouncementPage.css";

function AddAnnouncementPage() {
  const navigate = useNavigate();

  const [draft, setDraft] = useState<Announcement | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function submit(
    payload: AnnouncementPayload,
    shouldPublish: boolean
  ): Promise<boolean> {
    setIsSaving(true);
    setError(null);
    setFieldErrors({});

    let current = draft;
    let draftSaved = false;

    try {
      current = current
        ? await updateAnnouncement(current.id, payload)
        : await createAnnouncement(payload);

      setDraft(current);
      draftSaved = true;

      if (shouldPublish) {
        current = await publishAnnouncement(current.id);
        setDraft(current);
      }

      navigate("/organizer/announcements", {
        state: {
          notice: shouldPublish ? "Announcement published." : "Draft saved.",
        },
      });

      return true;
    } catch (err) {
      const apiError = getApiError(err);

      setError(
        shouldPublish && draftSaved
          ? `Draft saved, but publishing failed. ${apiError.message}`
          : apiError.message
      );
      setFieldErrors(apiError.fieldErrors ?? {});

      return false;
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="announcement-page">
      {error && (
        <div className="announcement-page__error" role="alert">
          {error}
        </div>
      )}

      <AnnouncementForm
        mode="create"
        isSaving={isSaving}
        fieldErrors={fieldErrors}
        canPublish
        onSave={(payload) => submit(payload, false)}
        onPublish={(payload) => submit(payload, true)}
        onCancel={() => navigate("/organizer/announcements")}
      />
    </section>
  );
}

export default AddAnnouncementPage;
