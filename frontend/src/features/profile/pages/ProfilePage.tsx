import { useEffect, useState, type FormEvent } from "react";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import OnboardingLayout from "../../onboarding/components/OnboardingLayout";
import { useAuth } from "../../auth/hooks/useAuth";
import { getOwnProfile, updateOwnProfile } from "../api/profile.api";
import type { OwnProfile } from "../types/profile.types";
import { Link } from "react-router-dom";
import "../../auth/components/AuthForm.css";

function ProfilePage() {
  const { refreshUser } = useAuth();
  const [profile, setProfile] = useState<OwnProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void getOwnProfile()
      .then(setProfile)
      .catch((err) => setError(getApiError(err).message))
      .finally(() => setLoading(false));
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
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
      {loading && <p>Loading profile…</p>}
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
              <option value="prefer_not_to_say">Prefer not to say</option>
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
                {[0, 1, 2, 3, 4, 5, 6, 7].map((year) => (
                  <option key={year} value={year}>
                    Year {year}
                  </option>
                ))}
              </select>
            </div>
          )}
          <button className="form-submit" type="submit" disabled={saving}>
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
