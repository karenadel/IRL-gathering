import type { ReactNode } from "react";

import ProfileIcon, { type ProfileIconName } from "./ProfileIcon";

interface ProfileCardProps {
  icon: ProfileIconName;
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

function ProfileCard({
  icon,
  title,
  description,
  action,
  children,
  className,
}: ProfileCardProps) {
  return (
    <section
      className={["profile-card", className].filter(Boolean).join(" ")}
    >
      <header className="profile-card__head">
        <span className="profile-card__icon" aria-hidden="true">
          <ProfileIcon name={icon} size={18} />
        </span>

        <div className="profile-card__heading">
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>

        {action && <div className="profile-card__action">{action}</div>}
      </header>

      <div className="profile-card__body">{children}</div>
    </section>
  );
}

export default ProfileCard;
