import { Link } from "react-router-dom";

import ProfileAvatar from "../../../shared/components/ProfileAvatar";
import {
  AccountStateBadge,
  ApprovalBadge,
  StatusBadge,
} from "../../admin/components/StatusBadge";
import type { RolePresentation } from "../config/profilePresentation";
import type {
  OwnProfile,
  ProfileAccountSummary,
} from "../types/profile.types";
import ProfileIcon from "./ProfileIcon";

interface ProfileHeaderProps {
  profile: OwnProfile;
  account: ProfileAccountSummary;
  role: RolePresentation;
  preview: boolean;
  onEdit: () => void;
}

function ProfileHeader({
  profile,
  account,
  role,
  preview,
  onEdit,
}: ProfileHeaderProps) {
  return (
    <section className="profile-hero" aria-labelledby="profile-name">
      <div className="profile-hero__aurora" aria-hidden="true">
        <span className="profile-hero__blob profile-hero__blob--pink" />
        <span className="profile-hero__blob profile-hero__blob--lavender" />
        <span className="profile-hero__blob profile-hero__blob--cream" />
      </div>

      <div className="profile-hero__body">
        <div className="profile-portrait">
          <div className="profile-portrait__ring">
            <ProfileAvatar
              name={profile.fullName}
              className="profile-portrait__avatar"
            />
            <span className="profile-portrait__camera" aria-hidden="true">
              <ProfileIcon name="camera" size={15} />
            </span>
          </div>

          <span className="profile-portrait__note">
            Photo placeholder
            <small>Uploads are coming soon</small>
          </span>
        </div>

        <div className="profile-hero__identity">
          <span className="profile-hero__eyebrow">
            <span aria-hidden="true" />
            Your IRL profile
          </span>

          <div className="profile-hero__name-row">
            <h1 id="profile-name">{profile.fullName}</h1>
            <span className="profile-role-chip">{role.label}</span>
          </div>

          <p className="profile-hero__email">{profile.email}</p>

          <div className="profile-hero__badges">
            <StatusBadge tone={account.emailVerified ? "success" : "warning"}>
              {account.emailVerified
                ? "Email verified"
                : "Email not verified"}
            </StatusBadge>

            <AccountStateBadge state={account.accountState} />

            {profile.role === "moderator" &&
              account.moderatorApprovalStatus && (
                <ApprovalBadge status={account.moderatorApprovalStatus} />
              )}
          </div>

          <p className="profile-hero__tagline">{role.tagline}</p>
        </div>

        <div className="profile-hero__actions">
          <button
            type="button"
            className="profile-button profile-button--primary"
            onClick={onEdit}
          >
            <ProfileIcon name="sparkles" size={16} />
            Edit profile
          </button>

          <Link
            className="profile-button"
            to={preview ? "/preview/change-password" : "/change-password"}
          >
            <ProfileIcon name="lock" size={16} />
            Change password
          </Link>
        </div>
      </div>
    </section>
  );
}

export default ProfileHeader;
