import { AnnouncementFormSkeleton } from "../../../shared/components/ContentSkeletons";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import AnnouncementForm from "../components/AnnouncementForm";

import useAnnouncement from "../hooks/useAnnouncement";

import {
  publishAnnouncement,
  updateAnnouncement,
} from "../api/announcements.api";

import type { AnnouncementPayload } from "../types/announcement.types";

import { getApiError } from "../../../shared/utils/getErrorMessage";

import { ErrorState } from "../../../shared/components/PageState";

import "./AnnouncementPage.css";

function EditAnnouncementPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { announcement, isLoading, error: loadError, refetch } =
    useAnnouncement(id);

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function backToList() {
    navigate("/organizer/announcements");
  }

  async function submit(
    payload: AnnouncementPayload,
    shouldPublish: boolean
  ): Promise<boolean> {
    if (!announcement) return false;

    setIsSaving(true);
    setError(null);
    setFieldErrors({});

    let saved = false;

    try {
      await updateAnnouncement(announcement.id, payload);
      saved = true;

      if (shouldPublish) {
        await publishAnnouncement(announcement.id);
      }

      navigate("/organizer/announcements", {
        state: {
          notice: shouldPublish
            ? "Announcement published."
            : "Announcement updated.",
        },
      });

      return true;
    } catch (err) {
      const apiError = getApiError(err);

      setError(
        shouldPublish && saved
          ? `Changes saved, but publishing failed. ${apiError.message}`
          : apiError.message
      );
      setFieldErrors(apiError.fieldErrors ?? {});

      return false;
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return <AnnouncementFormSkeleton />;
  }

  if (!announcement) {
    return (
      <ErrorState
        title="Couldn't load this announcement"
        message={loadError ?? "Something went wrong while loading it."}
        onRetry={() => void refetch()}
      >
        <button type="button" onClick={backToList}>
          Back to announcements
        </button>
      </ErrorState>
    );
  }

  if (
    announcement.lifecycleState !== "draft" &&
    announcement.lifecycleState !== "published"
  ) {
    return (
      <ErrorState
        title="This announcement can't be edited"
        message={
          <>
            Only draft and published announcements can be edited. This one is{" "}
            {announcement.lifecycleState}.
          </>
        }
      >
        <button type="button" onClick={backToList}>
          Back to announcements
        </button>
      </ErrorState>
    );
  }

  const canPublish = announcement.lifecycleState === "draft";

  return (
    <section className="announcement-page">
      {error && (
        <div className="announcement-page__error" role="alert">
          {error}
        </div>
      )}

      <AnnouncementForm
        mode="edit"
        initialAnnouncement={announcement}
        isSaving={isSaving}
        fieldErrors={fieldErrors}
        canPublish={canPublish}
        onSave={(payload) => submit(payload, false)}
        onPublish={(payload) => submit(payload, true)}
        onCancel={backToList}
      />
    </section>
  );
}

export default EditAnnouncementPage;
