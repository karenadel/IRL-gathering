
import { useEffect, useState, type FormEvent } from "react";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import { LoadingState } from "../../../shared/components/PageState";
import OnboardingLayout from "../../onboarding/components/OnboardingLayout";
import { useAuth } from "../../auth/hooks/useAuth";
import { getOwnProfile, updateOwnProfile } from "../api/profile.api";
import type { OwnProfile } from "../types/profile.types";
import { Link } from "react-router-dom";

import "../../auth/components/AuthForm.css";

// Fake profile used only for development previews
const PREVIEW_PROFILE: OwnProfile = {
  id: "preview",
  fullName: "Preview Student",
  email: "preview@eng-st.cu.edu.eg",
  role: "student",
  gender: "female",
  contact: "+201012345678",
  academicYear: 2,
};

interface Props {
  /** Dev preview only: fake data, no API calls, nothing is saved. */
  preview?: boolean;
}

function ProfilePage({ preview = false }: Props) {
  const { refreshUser } = useAuth();

  const [profile, setProfile] = useState<OwnProfile | null>(
    preview ? PREVIEW_PROFILE : null
  );
  const [loading, setLoading] = useState(!preview);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (preview) return;

    void getOwnProfile()
      .then(setProfile)
      .catch((err) => setError(getApiError(err).message))
      .finally(() => setLoading(false));
  }, [preview]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    // Preview mode: update local state only, without calling the API
    if (preview) {
      const form = new FormData(e.currentTarget);

      setProfile((p) =>
        p
          ? {
              ...p,
              fullName: String(form.get("fullName") ?? p.fullName),
              contact: String(form.get("contact") ?? p.contact),
            }
          : p
      );

      setNotice("Preview only. Nothing was saved.");
      return;
    }

    const form = new FormData(e.currentTarget);
    const academicYear = form.get("academicYear");
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateOwnProfile({
        fullName: String(form.get("fullName") ?? "").trim(),
        gender: String(form.get("gender")) as OwnProfile["gender"],
        contact: String(form.get("contact") ?? "").trim(),
        ...(profile?.role === "student" && academicYear
          ? { academicYear: Number(academicYear) }
          : {}),
      });
      setProfile(updated);
      await refreshUser();
      setNotice("Profile updated.");
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <OnboardingLayout
      title="Your profile."
      intro="Keep the account details other members and organizers use up to date."
    >
      {loading && <LoadingState message="Loading profile…" />}

      {!loading && profile && (
        <form onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="profile-name">Full name</label>
            <input
              id="profile-name"
              name="fullName"
              defaultValue={profile.fullName}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="profile-email">Email</label>
            <input
              id="profile-email"
              type="email"
              value={profile.email}
              disabled
            />
          </div>

          <div className="form-field">
            <label htmlFor="profile-gender">Gender</label>
            <select
              id="profile-gender"
              name="gender"
              defaultValue={profile.gender}
              required
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="profile-contact">Contact number</label>
            <input
              id="profile-contact"
              name="contact"
              type="tel"
              defaultValue={profile.contact}
              required
            />
          </div>

          {profile.role === "student" && (
            <div className="form-field">
              <label htmlFor="profile-year">Academic year</label>
              <select
                id="profile-year"
                name="academicYear"
                defaultValue={profile.academicYear ?? 1}
              >
                {[0, 1, 2, 3, 4, 5].map((year) => (
                  <option key={year} value={year}>
                    Year {year}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            className="form-submit"
            type="submit"
            disabled={saving}
          >
            {saving ? "Saving…" : "Save profile"}
          </button>
        </form>
      )}

      {notice && (
        <p className="form-message form-message--ok" role="status">
          {notice}
        </p>
      )}

      {error && (
        <p className="form-message form-message--err" role="alert">
          {error}
        </p>
      )}

      <p className="form-footer">
        <Link to="/change-password" className="link">
          Change password
        </Link>
      </p>
    </OnboardingLayout>
  );
}

export default ProfilePage;
