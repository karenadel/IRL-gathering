import { useRef, useState } from "react";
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
  onUploadPhoto?: (file: File) => Promise<void>;
  onRemovePhoto?: () => Promise<void>;
}

function ProfileHeader({
  profile,
  account,
  role,
  preview,
  onEdit,
  onUploadPhoto,
  onRemovePhoto,
}: ProfileHeaderProps) {
  const photoInput = useRef<HTMLInputElement>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  async function changePhoto(file: File) {
    if (!onUploadPhoto) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setPhotoError("Choose a JPEG, PNG or WebP image under 2 MB.");
      return;
    }
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      await onUploadPhoto(file);
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : "Could not upload photo.");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function removePhoto() {
    if (!onRemovePhoto) return;
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      await onRemovePhoto();
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : "Could not remove photo.");
    } finally {
      setPhotoBusy(false);
    }
  }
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
              imageUrl={profile.profilePhotoUrl}
              className="profile-portrait__avatar"
            />
            <span className="profile-portrait__camera" aria-hidden="true">
              <ProfileIcon name="camera" size={15} />
            </span>
          </div>

          {onUploadPhoto && <>
            <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp"
              aria-label="Choose profile photo" style={{ display: "none" }}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void changePhoto(file);
                event.target.value = "";
              }} />
            <button type="button" className="profile-portrait__photo-action" disabled={photoBusy}
              onClick={() => photoInput.current?.click()}>
              {photoBusy ? "Saving…" : profile.profilePhotoUrl ? "Change photo" : "Add photo"}
            </button>
            {profile.profilePhotoUrl && <button type="button" className="profile-portrait__photo-action" disabled={photoBusy}
              onClick={() => void removePhoto()}>Remove photo</button>}
            {photoError && <span className="profile-portrait__error" role="alert">{photoError}</span>}
          </>}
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
