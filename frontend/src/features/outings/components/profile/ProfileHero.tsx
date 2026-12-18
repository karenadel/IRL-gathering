import type { ReactNode } from "react";

import ProfileAvatar from "../../../../shared/components/ProfileAvatar";

interface ProfileHeroProps {
  fullName: string;
  profilePhotoUrl?: string | null;
  eyebrow?: string;
  stats?: ReactNode;
}

function ProfileHero({
  fullName,
  profilePhotoUrl,
  eyebrow = "Student profile",
  stats,
}: ProfileHeroProps) {
  return (
    <section className="sp-hero-card" aria-labelledby="public-profile-name">
      <div className="sp-hero-banner">
        <div className="sp-hero-banner__pattern" aria-hidden="true" />
        <div className="sp-hero-banner__glow" aria-hidden="true" />
      </div>

      <div className="sp-hero-content">
        <div className="sp-hero-avatar-wrap">
          <ProfileAvatar
            name={fullName}
            imageUrl={profilePhotoUrl}
            className="sp-hero-avatar"
          />
        </div>

        <div className="sp-hero-identity">
          <span className="sp-eyebrow">{eyebrow}</span>
          <h1 id="public-profile-name" className="sp-hero-name">
            {fullName}
          </h1>
        </div>

        {stats ? <div className="sp-stats-grid">{stats}</div> : null}
      </div>
    </section>
  );
}

export default ProfileHero;
