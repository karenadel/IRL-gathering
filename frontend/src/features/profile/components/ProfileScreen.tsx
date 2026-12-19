import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import NotificationBell from "../../notifications/NotificationBell";
import Logo from "../../../shared/components/Logo";
import WorkspaceFooter from "../../../shared/components/WorkspaceFooter";
import ThemeToggle from "../../../shared/theme/ThemeToggle";
import { ROLE_PRESENTATION } from "../config/profilePresentation";
import type {
  OwnProfile,
  OwnProfileUpdate,
  ProfileAccountSummary,
  ProfileExtras,
  ProfileSaveResult,
} from "../types/profile.types";
import AccountActions from "./AccountActions";
import AccountSettings from "./AccountSettings";
import EditProfileModal from "./EditProfileModal";
import PersonalInformation from "./PersonalInformation";
import ProfileHeader from "./ProfileHeader";
import ProfileIcon from "./ProfileIcon";
import RoleDetails from "./RoleDetails";

import "../profile.css";

interface ProfileScreenProps {
  profile: OwnProfile;
  account: ProfileAccountSummary;
  extras: ProfileExtras;
  preview?: boolean;
  extrasError?: string | null;
  notice?: string | null;
  onDismissNotice?: () => void;
  banner?: ReactNode;
  toolbar?: ReactNode;
  onSave: (update: OwnProfileUpdate) => Promise<ProfileSaveResult>;
  onUploadPhoto?: (file: File) => Promise<void>;
  onRemovePhoto?: () => Promise<void>;
  onSignOut?: () => void;
  isSigningOut?: boolean;
}

function ProfileScreen({
  profile,
  account,
  extras,
  preview = false,
  extrasError,
  notice,
  onDismissNotice,
  banner,
  toolbar,
  onSave,
  onUploadPhoto,
  onRemovePhoto,
  onSignOut,
  isSigningOut = false,
}: ProfileScreenProps) {
  const [isEditing, setIsEditing] = useState(false);
  const role = ROLE_PRESENTATION[profile.role];
  const workspacePath = preview ? role.previewWorkspacePath : role.workspacePath;
  // Moderators no longer get a dedicated "Moderator access" card, so their
  // remaining cards are rebalanced: settings move beside personal information
  // and the side column keeps the action card and flourish.
  const isModerator = profile.role === "moderator";
  const isOrganizer = profile.role === "organizer";
  const flourish = (
    <div className="profile-flourish" aria-hidden="true">
      <span className="profile-flourish__orb" />
      <p>In real life,<br /><em>together.</em></p>
    </div>
  );

  return (
    <div className="profile-screen">
      <div className="profile-flow" aria-hidden="true">
        <span className="profile-flow__blob profile-flow__blob--one" />
        <span className="profile-flow__blob profile-flow__blob--two" />
        <span className="profile-flow__blob profile-flow__blob--three" />
        <span className="profile-flow__grain" />
      </div>

      <header className="profile-topbar">
        <div className="profile-topbar__left">
          <ThemeToggle />
          <Link to="/" className="profile-topbar__brand" aria-label="IRL home">
            <Logo className="profile-topbar__logo" />
            <span className="profile-topbar__divider" aria-hidden="true" />
            <span className="profile-topbar__label">Profile</span>
          </Link>
        </div>

        <div className="profile-topbar__right">
          {!preview && <NotificationBell />}
          {preview && (
            <span className="profile-topbar__preview">Dev preview</span>
          )}

          <Link to={workspacePath} className="profile-topbar__back">
            <ProfileIcon name="arrow" size={15} />
            {role.workspaceLabel}
          </Link>
        </div>
      </header>

      <main className="profile-canvas">
        {banner}

        {toolbar}

        {notice && (
          <div
            className={[
              "profile-toast",
              preview ? "profile-toast--preview" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            role="status"
          >
            <span className="profile-toast__icon" aria-hidden="true">
              <ProfileIcon name="sparkles" size={16} />
            </span>
            <p>{notice}</p>
            {onDismissNotice && (
              <button
                type="button"
                className="profile-toast__close"
                onClick={onDismissNotice}
                aria-label="Dismiss message"
              >
                ×
              </button>
            )}
          </div>
        )}

        <ProfileHeader
          profile={profile}
          account={account}
          role={role}
          preview={preview}
          onEdit={() => setIsEditing(true)}
          onUploadPhoto={onUploadPhoto}
          onRemovePhoto={onRemovePhoto}
        />

        <div className="profile-grid">
          <div className="profile-column profile-column--main">
            <PersonalInformation profile={profile} />
            {isModerator ? (
              <AccountSettings
                profile={profile}
                account={account}
                preview={preview}
              />
            ) : (
              <RoleDetails
                profile={profile}
                account={account}
                extras={extras}
                preview={preview}
                extrasError={extrasError}
              />
            )}
          </div>

          <aside className="profile-column profile-column--side">
            {!isModerator && (
              <AccountSettings
                profile={profile}
                account={account}
                preview={preview}
              />
            )}
            <AccountActions
              preview={preview}
              onSignOut={onSignOut}
              isSigningOut={isSigningOut}
            />

            {!isOrganizer && flourish}
          </aside>
        </div>
        {isOrganizer && <div className="profile-flourish-row">{flourish}</div>}
      </main>

      <WorkspaceFooter className="irl-workspace-footer--profile" />

      {isEditing && (
        <EditProfileModal
          profile={profile}
          onClose={() => setIsEditing(false)}
          onSave={onSave}
        />
      )}
    </div>
  );
}

export default ProfileScreen;
