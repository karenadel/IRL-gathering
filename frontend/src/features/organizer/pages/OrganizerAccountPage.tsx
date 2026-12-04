import { useEffect, useState } from "react";

import { useAuth } from "../../auth/hooks/useAuth";
import {
  getOwnProfile,
  updateOwnProfile,
} from "../../profile/api/profile.api";
import type {
  OwnProfile,
  OwnProfileUpdate,
} from "../../profile/types/profile.types";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import {
  ErrorState,
  LoadingState,
} from "../../../shared/components/PageState";

import OrganizerAccountForm from "../components/OrganizerAccountForm";

import "./OrganizerAccountPage.css";

function OrganizerAccountPage() {
  const { user, logout, refreshUser } = useAuth();

  const [profile, setProfile] = useState<OwnProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [attempt, setAttempt] = useState(0);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getOwnProfile()
      .then((data) => {
        if (!cancelled) setProfile(data);
      })
      .catch((err) => {
        if (!cancelled) setError(getApiError(err).message);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  function retry() {
    setError(null);
    setIsLoading(true);
    setAttempt((n) => n + 1);
  }

  async function handleSave(data: OwnProfileUpdate): Promise<boolean> {
    setIsSaving(true);
    setError(null);
    setFieldErrors({});

    try {
      const updated = await updateOwnProfile(data);

      setProfile(updated);
      setFormKey((key) => key + 1);
      await refreshUser();

      return true;
    } catch (err) {
      const apiError = getApiError(err);

      setError(apiError.message);
      setFieldErrors(apiError.fieldErrors ?? {});

      return false;
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return <LoadingState message="Loading account profile…" />;
  }

  if (!profile) {
    return (
      <ErrorState
        title="Couldn't load your account"
        message={error ?? "Something went wrong while loading your account."}
        onRetry={retry}
      />
    );
  }

  return (
    <section className="organizer-account">
      {error && (
        <div className="organizer-account__error" role="alert">
          {error}
        </div>
      )}

      <OrganizerAccountForm
        key={formKey}
        profile={profile}
        user={user}
        isSaving={isSaving}
        fieldErrors={fieldErrors}
        onSave={handleSave}
      />

      <div className="organizer-account__signout">
        <button
          type="button"
          className="organizer-account__signout-button"
          onClick={() => void logout()}
        >
          Sign out
        </button>
      </div>
    </section>
  );
}

export default OrganizerAccountPage;
