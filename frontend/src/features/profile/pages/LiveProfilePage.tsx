import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../../auth/hooks/useAuth";
import { listMyStaffInvitations } from "../../admin/api/staff-invitations.api";
import { getInterests, getMyInterestIds } from "../../interests/api/interests.api";
import type { Interest } from "../../interests/types/interests.types";
import { getMyOrganization } from "../../organizer/api/organization.api";
import { getEarnedBadges, type EarnedBadge } from "../../quests/api/quests.api";
import {
  ErrorState,
  LoadingState,
} from "../../../shared/components/PageState";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { deleteOwnPhoto, getOwnProfile, updateOwnProfile, uploadOwnPhoto } from "../api/profile.api";
import type {
  OwnProfile,
  OwnProfileUpdate,
  ProfileAccountSummary,
  ProfileExtras,
  ProfileSaveResult,
} from "../types/profile.types";
import ProfileScreen from "../components/ProfileScreen";

const EMPTY_EXTRAS: ProfileExtras = {
  interests: [],
  organization: null,
};

function LiveProfilePage() {
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<OwnProfile | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [extras, setExtras] = useState<ProfileExtras>(EMPTY_EXTRAS);
  const [extrasError, setExtrasError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingInvitations, setPendingInvitations] = useState(0);
  const [earnedBadges, setEarnedBadges] = useState<EarnedBadge[]>([]);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      setLoadError(null);
      setExtrasError(null);
      setNotice(null);

      try {
        const data = await getOwnProfile();
        if (cancelled) return;

        setProfile(data);

        // Invitation visibility is optional profile chrome; a failure here must
        // not hide the profile itself.
        const invitations = await listMyStaffInvitations().catch(() => []);
        if (!cancelled) setPendingInvitations(invitations.length);

        if (data.role === "student") {
          // Badge chrome cannot block the profile's primary read/edit flow.
          void getEarnedBadges()
            .then((badges) => { if (!cancelled) setEarnedBadges(badges); })
            .catch(() => { if (!cancelled) setEarnedBadges([]); });
          try {
            const [catalog, selectedIds] = await Promise.all([
              getInterests(),
              getMyInterestIds(),
            ]);

            const selected = new Set(selectedIds);
            const interests: Interest[] = catalog.filter((interest) =>
              selected.has(interest.id)
            );

            if (!cancelled) {
              setExtras({ interests, organization: null });
            }
          } catch (error) {
            if (!cancelled) {
              setExtrasError(getApiError(error).message);
              setExtras(EMPTY_EXTRAS);
            }
          }
        } else if (data.role === "organizer") {
          try {
            const organization = await getMyOrganization();
            if (!cancelled) {
              setExtras({ interests: [], organization });
            }
          } catch (error) {
            const apiError = getApiError(error);

            if (!cancelled) {
              if (apiError.status === 404) {
                setExtras({ interests: [], organization: null });
              } else {
                setExtrasError(apiError.message);
                setExtras(EMPTY_EXTRAS);
              }
            }
          }
        } else if (!cancelled) {
          setExtras(EMPTY_EXTRAS);
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(getApiError(error).message);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  async function handleSave(
    update: OwnProfileUpdate
  ): Promise<ProfileSaveResult> {
    try {
      const updated = await updateOwnProfile(update);
      setProfile(updated);
      setNotice("Your profile has been updated.");
      await refreshUser();

      return { ok: true };
    } catch (error) {
      const apiError = getApiError(error);

      return {
        ok: false,
        message: apiError.message,
        fieldErrors: apiError.fieldErrors,
      };
    }
  }

  async function handleUploadPhoto(file: File) {
    try {
      const profilePhotoUrl = await uploadOwnPhoto(file);
      setProfile((current) => current && { ...current, profilePhotoUrl });
      await refreshUser();
      setNotice("Your photo has been updated.");
    } catch (error) {
      throw new Error(getApiError(error).message, { cause: error });
    }
  }

  async function handleRemovePhoto() {
    try {
      await deleteOwnPhoto();
      setProfile((current) => current && { ...current, profilePhotoUrl: null });
      await refreshUser();
      setNotice("Your photo has been removed.");
    } catch (error) {
      throw new Error(getApiError(error).message, { cause: error });
    }
  }

  async function handleSignOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await logout();
      navigate("/login", { replace: true, state: null });
    } finally {
      setIsSigningOut(false);
    }
  }

  if (!user) {
    return <LoadingState fullPage message="Loading your account…" />;
  }

  if (isLoading) {
    return <LoadingState fullPage message="Loading your profile…" />;
  }

  if (loadError || !profile) {
    return (
      <ErrorState
        fullPage
        title="We couldn't load your profile"
        message={
          loadError ?? "Something went wrong while loading your profile."
        }
        onRetry={() => setAttempt((current) => current + 1)}
      />
    );
  }

  const account: ProfileAccountSummary = {
    accountState: user.accountState,
    emailVerified: user.emailVerified,
    onboardingComplete: user.onboardingComplete,
    moderatorApprovalStatus: user.moderatorApprovalStatus,
  };

  return (
    <ProfileScreen
      profile={profile}
      account={account}
      extras={extras}
      extrasError={extrasError}
      notice={notice}
      banner={<>
        {pendingInvitations > 0 && (
          <div className="profile-invitation-banner" role="status">
            <span>
              You have {pendingInvitations} pending staff invitation
              {pendingInvitations === 1 ? "" : "s"}.
            </span>
            <Link to="/invitations">Review invitations</Link>
          </div>
        )}
        {profile.role === "student" && (
          <section className="profile-invitation-banner" aria-label="Quest badges">
            <span>
              <strong>Your badges</strong>
              {earnedBadges.length > 0
                ? ` · ${earnedBadges.map((badge) => badge.name).join(" · ")}`
                : " · Your first adventure awaits"}
            </span>
            <Link to="/student/quests">View quests and badge wall</Link>
          </section>
        )}
      </>}
      onDismissNotice={() => setNotice(null)}
      onSave={handleSave}
      onUploadPhoto={handleUploadPhoto}
      onRemovePhoto={handleRemovePhoto}
      onSignOut={() => void handleSignOut()}
      isSigningOut={isSigningOut}
    />
  );
}

export default LiveProfilePage;
