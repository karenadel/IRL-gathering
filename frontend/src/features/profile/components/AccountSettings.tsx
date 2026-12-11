import { Link } from "react-router-dom";

import { StatusBadge } from "../../admin/components/StatusBadge";
import { ROLE_PRESENTATION } from "../config/profilePresentation";
import type {
  OwnProfile,
  ProfileAccountSummary,
} from "../types/profile.types";
import ProfileCard from "./ProfileCard";
import ProfileIcon from "./ProfileIcon";

interface AccountSettingsProps {
  profile: OwnProfile;
  account: ProfileAccountSummary;
  preview: boolean;
}

function AccountSettings({
  profile,
  account,
  preview,
}: AccountSettingsProps) {
  const showSetup =
    profile.role === "student" || profile.role === "organizer";

  return (
    <ProfileCard
      icon="settings"
      title="Account settings"
      description="Sign-in details and access for this account."
    >
      <div className="profile-settings">
        <div className="profile-setting">
          <span className="profile-setting__icon" aria-hidden="true">
            <ProfileIcon name="mail" size={17} />
          </span>

          <div className="profile-setting__copy">
            <span>Email address</span>
            <strong>{profile.email}</strong>
            <StatusBadge
              tone={account.emailVerified ? "success" : "warning"}
            >
              {account.emailVerified ? "Verified" : "Not verified"}
            </StatusBadge>
          </div>
        </div>

        <div className="profile-setting">
          <span className="profile-setting__icon" aria-hidden="true">
            <ProfileIcon name="lock" size={17} />
          </span>

          <div className="profile-setting__copy">
            <span>Password</span>
            <strong>Keep your account secure</strong>
            <Link
              className="profile-inline-link"
              to={preview ? "/preview/change-password" : "/change-password"}
            >
              Change password
              <ProfileIcon name="arrow" size={14} />
            </Link>
          </div>
        </div>

        <div className="profile-setting">
          <span className="profile-setting__icon" aria-hidden="true">
            <ProfileIcon name="shield" size={17} />
          </span>

          <div className="profile-setting__copy">
            <span>Access level</span>
            <strong>{ROLE_PRESENTATION[profile.role].label}</strong>
            {showSetup && (
              <StatusBadge
                tone={account.onboardingComplete ? "success" : "warning"}
              >
                {account.onboardingComplete
                  ? "Setup complete"
                  : "Setup in progress"}
              </StatusBadge>
            )}
          </div>
        </div>
      </div>
    </ProfileCard>
  );
}

export default AccountSettings;
