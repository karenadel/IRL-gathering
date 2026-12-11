import ProfileCard from "./ProfileCard";
import ProfileIcon from "./ProfileIcon";

interface AccountActionsProps {
  preview: boolean;
  onSignOut?: () => void;
}

function AccountActions({ preview, onSignOut }: AccountActionsProps) {
  return (
    <ProfileCard
      icon="logout"
      title="Account actions"
      description="End this session when you're done."
      className="profile-card--actions"
    >
      <button
        type="button"
        className="profile-signout"
        onClick={onSignOut}
        disabled={preview || !onSignOut}
      >
        <ProfileIcon name="logout" size={17} />
        Sign out
      </button>

      <p className="profile-card__note">
        {preview
          ? "Sign out is disabled in this preview."
          : "Signing out ends this session on this device. You can sign back in anytime."}
      </p>
    </ProfileCard>
  );
}

export default AccountActions;
