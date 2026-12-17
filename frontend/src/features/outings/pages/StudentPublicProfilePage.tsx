import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import StudentSidebar from "../../student-home/components/StudentSidebar";
import "../../student-home/styles/student-home.css";
import "../styles/outing-details.css";
import "../styles/student-outings.css";
import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError, type ApiError } from "../../../shared/utils/getErrorMessage";
import ProfileAvatar from "../../../shared/components/ProfileAvatar";
import { getPublicStudentProfile } from "../services/outingService";
import type { PublicStudentProfile } from "../types/outing.types";
import { formatAcademicYearLabel } from "../utils/outingFormatters";

function StudentPublicProfilePage() {
  const { studentId } = useParams<{ studentId: string }>();
  const navigate = useNavigate();
  const { user, isLoading: authLoading } = useAuth();

  const canLoad =
    !authLoading && Boolean(user && user.role === "student" && user.emailVerified);

  const [retryCount, setRetryCount] = useState(0);
  const fetchKey = `${studentId ?? ""}|retry=${retryCount}`;

  const [profileState, setProfileState] = useState<{
    key: string;
    profile: PublicStudentProfile | null;
    error: ApiError | null;
  }>({
    key: "",
    profile: null,
    error: null,
  });

  useEffect(() => {
    if (!canLoad || !studentId) return;
    let cancelled = false;

    getPublicStudentProfile(studentId)
      .then((profile) => {
        if (cancelled) return;
        setProfileState({
          key: fetchKey,
          profile,
          error: null,
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setProfileState({
          key: fetchKey,
          profile: null,
          error: getApiError(error),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [canLoad, studentId, fetchKey]);

  const isLoading =
    authLoading || (canLoad && Boolean(studentId) && profileState.key !== fetchKey);

  const profile = profileState.profile;

  return (
    <div className="student-home-layout">
      <StudentSidebar />

      <main className="student-home-main">
        <div className="student-public-profile-page">
          <button
            type="button"
            className="outing-details-back"
            style={{ background: "none", border: "none", padding: 0, cursor: "pointer" }}
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Back</span>
          </button>

          {isLoading ? (
            <div className="dashboard-state-box" role="status">
              <span>Loading student profile...</span>
            </div>
          ) : profileState.error ? (
            <div
              className="dashboard-state-box dashboard-state-box--error"
              role="alert"
            >
              <span>
                {profileState.error.status === 404
                  ? "This student profile could not be found or is unavailable."
                  : profileState.error.message}
              </span>
              {profileState.error.status !== 404 && (
                <button
                  type="button"
                  className="dashboard-retry-button"
                  onClick={() => setRetryCount((count) => count + 1)}
                >
                  Retry
                </button>
              )}
            </div>
          ) : profile ? (
            <>
              <section className="student-profile-banner">
                <ProfileAvatar
                  name={profile.fullName}
                  imageUrl={profile.profilePhotoUrl}
                  className="student-profile-avatar-lg"
                />
                <div className="student-profile-banner__copy">
                  <h1>{profile.fullName}</h1>
                  <div className="student-profile-badges">
                    <span className="student-profile-badge">
                      {formatAcademicYearLabel(profile.academicYear)}
                    </span>
                    <span className="student-profile-badge">
                      {profile.hostedOutingsCount}{" "}
                      {profile.hostedOutingsCount === 1
                        ? "outing hosted"
                        : "outings hosted"}
                    </span>
                  </div>
                </div>
              </section>

              <section className="student-profile-card">
                <h2>Interests</h2>
                {profile.interests.length === 0 ? (
                  <p className="outing-details-empty">
                    No public interests listed yet.
                  </p>
                ) : (
                  <div className="student-profile-interests">
                    {profile.interests.map((interest) => (
                      <span
                        className="student-profile-interest-chip"
                        key={interest.id}
                      >
                        {interest.name}
                        {interest.category ? ` · ${interest.category}` : ""}
                      </span>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>
      </main>
    </div>
  );
}

export default StudentPublicProfilePage;
