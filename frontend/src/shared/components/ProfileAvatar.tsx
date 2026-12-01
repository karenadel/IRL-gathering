import { getInitials } from "../utils/initials";

import "./ProfileAvatar.css";

interface ProfileAvatarProps {
  name: string | null | undefined;
  /** Profile photo URL. Falls back to initials when absent. */
  imageUrl?: string | null;
  className?: string;
}

/** Round avatar: shows the photo when one exists, otherwise the person's initials. */
function ProfileAvatar({ name, imageUrl, className }: ProfileAvatarProps) {
  return (
    <span
      className={["profile-avatar", className].filter(Boolean).join(" ")}
      aria-hidden="true"
    >
      {imageUrl ? (
        <img src={imageUrl} alt="" />
      ) : (
        <span>{getInitials(name)}</span>
      )}
    </span>
  );
}

export default ProfileAvatar;
