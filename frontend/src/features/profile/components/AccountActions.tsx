import { useState } from "react";

import ConfirmDialog from "../../../shared/components/ConfirmDialog/ConfirmDialog";
import ProfileCard from "./ProfileCard";
import ProfileIcon from "./ProfileIcon";

interface AccountActionsProps {
  preview: boolean;
  onSignOut?: () => void;
  isSigningOut?: boolean;
}

function AccountActions({
  preview,
  onSignOut,
  isSigningOut = false,
}: AccountActionsProps) {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const canSignOut = !preview && Boolean(onSignOut) && !isSigningOut;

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
        onClick={() => setIsConfirmOpen(true)}
        disabled={!canSignOut}
      >
        <ProfileIcon name="logout" size={17} />
        {isSigningOut ? "Signing out…" : "Sign out"}
      </button>

      <p className="profile-card__note">
        {preview
          ? "Sign out is disabled in this preview."
          : "Signing out ends this session on this device. You can sign back in anytime."}
      </p>

      {isConfirmOpen && onSignOut && (
        <ConfirmDialog
          title="Are you sure you want to sign out?"
          description="You'll need to sign back in to access your workspace. Any unsaved changes will be lost."
          confirmLabel="Sign out"
          cancelLabel="Stay signed in"
          tone="danger"
          isBusy={isSigningOut}
          onConfirm={() => {
            setIsConfirmOpen(false);
            onSignOut();
          }}
          onClose={() => setIsConfirmOpen(false)}
        />
      )}
    </ProfileCard>
  );
}

export default AccountActions;
