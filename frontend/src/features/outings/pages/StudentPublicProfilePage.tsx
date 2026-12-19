import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarCheck2,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  Sparkles,
} from "lucide-react";

import StudentSidebar from "../../student-home/components/StudentSidebar";
import "../../student-home/styles/student-home.css";
import "../styles/outing-details.css";
import "../styles/student-public-profile.css";
import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError, type ApiError } from "../../../shared/utils/getErrorMessage";
import { getPublicStudentProfile } from "../services/outingService";
import type { PublicStudentProfile } from "../types/outing.types";
import { formatAcademicYearLabel } from "../utils/outingFormatters";
import ProfileHero from "../components/profile/ProfileHero";
import StatTile from "../components/profile/StatTile";
import InterestChip from "../components/profile/InterestChip";
import EmptyState from "../components/profile/EmptyState";
import PageThemeToggle from "../../../shared/theme/PageThemeToggle";

const COLLAPSED_INTEREST_LIMIT = 12;

function StudentPublicProfilePage() {
  const { studentId } = useParams<{ studentId: string }>();
  const navigate = useNavigate();
  const { user, isLoading: authLoading } = useAuth();

  const canLoad =
    !authLoading && Boolean(user && user.role === "student" && user.emailVerified);

  const [retryCount, setRetryCount] = useState(0);
  const [showAllInterests, setShowAllInterests] = useState(false);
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

  const hasOverflowInterests =
    (profile?.interests.length ?? 0) > COLLAPSED_INTEREST_LIMIT;

  const visibleInterests = useMemo(() => {
    if (!profile) return [];
    if (showAllInterests || !hasOverflowInterests) {
      return profile.interests;
    }
    return profile.interests.slice(0, COLLAPSED_INTEREST_LIMIT);
  }, [profile, showAllInterests, hasOverflowInterests]);

  return (
    <div className="student-home-layout">
      <StudentSidebar />

      <main className="student-home-main">
        <PageThemeToggle />
        <div className="sp-page">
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
            <div className="sp-profile-card" role="status" aria-label="Loading student profile">
              <div className="sp-hero-card">
                <div className="sp-skeleton-block sp-skeleton-banner" />
                <div className="sp-hero-content">
                  <div className="sp-skeleton-block sp-skeleton-avatar" />
                  <div className="sp-skeleton-block sp-skeleton-line--sm" />
                  <div className="sp-skeleton-block sp-skeleton-line--lg" />
                  <div className="sp-stats-grid">
                    <div className="sp-skeleton-block sp-skeleton-tile" />
                    <div className="sp-skeleton-block sp-skeleton-tile" />
                  </div>
                </div>
              </div>
              <div className="sp-section-card">
                <div className="sp-skeleton-block sp-skeleton-line--sm" />
                <div className="sp-skeleton-chips">
                  <div className="sp-skeleton-block sp-skeleton-chip" />
                  <div className="sp-skeleton-block sp-skeleton-chip" />
                  <div className="sp-skeleton-block sp-skeleton-chip" />
                  <div className="sp-skeleton-block sp-skeleton-chip" />
                </div>
              </div>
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
            <div className="sp-profile-card">
              <ProfileHero
                fullName={profile.fullName}
                profilePhotoUrl={profile.profilePhotoUrl}
                stats={
                  <>
                    <StatTile
                      icon={<GraduationCap size={20} />}
                      value={formatAcademicYearLabel(profile.academicYear)}
                      label="Academic standing"
                    />
                    <StatTile
                      icon={<CalendarCheck2 size={20} />}
                      value={profile.hostedOutingsCount}
                      label={
                        profile.hostedOutingsCount === 1
                          ? "Outing hosted"
                          : "Outings hosted"
                      }
                    />
                  </>
                }
              />

              <section
                className="sp-section-card"
                aria-labelledby="public-profile-interests-heading"
              >
                <div className="sp-section-header">
                  <div>
                    <div className="sp-section-header__title-row">
                      <h2 id="public-profile-interests-heading">Interests</h2>

                    </div>
                    <p className="sp-section-header__subtitle">
                      Topics and activities this student enjoys around campus.
                    </p>
                  </div>
                </div>

                {profile.interests.length === 0 ? (
                  <EmptyState
                    icon={<Sparkles size={22} />}
                    title="No public interests yet"
                    description="This student hasn't added any public interests to their profile."
                  />
                ) : (
                  <>
                    <div className="sp-interests-grid">
                      {visibleInterests.map((interest) => (
                        <InterestChip
                          key={interest.id}
                          name={interest.name}
                          category={interest.category}
                        />
                      ))}
                    </div>

                    {hasOverflowInterests && (
                      <button
                        type="button"
                        className="sp-toggle-more"
                        onClick={() => setShowAllInterests((prev) => !prev)}
                      >
                        {showAllInterests ? (
                          <>
                            <ChevronUp size={15} aria-hidden="true" />
                            <span>Show fewer</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown size={15} aria-hidden="true" />
                            <span>
                              Show all {profile.interests.length} interests
                            </span>
                          </>
                        )}
                      </button>
                    )}
                  </>
                )}
              </section>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}

export default StudentPublicProfilePage;
