import {
  GENDER_LABELS,
  ROLE_PRESENTATION,
} from "../config/profilePresentation";
import type { OwnProfile } from "../types/profile.types";
import ProfileCard from "./ProfileCard";

interface PersonalInformationProps {
  profile: OwnProfile;
}

function PersonalInformation({ profile }: PersonalInformationProps) {
  return (
    <ProfileCard
      icon="person"
      title="Personal information"
      description="The basics that shape how you show up across IRL."
    >
      <dl className="profile-facts">
        <div className="profile-fact">
          <dt>Full name</dt>
          <dd>{profile.fullName}</dd>
        </div>

        <div className="profile-fact">
          <dt>Gender</dt>
          <dd>{GENDER_LABELS[profile.gender] ?? "Not specified"}</dd>
        </div>

        <div className="profile-fact">
          <dt>Contact</dt>
          <dd>{profile.contact || "Not provided"}</dd>
        </div>

        <div className="profile-fact">
          <dt>Account type</dt>
          <dd>{ROLE_PRESENTATION[profile.role].label}</dd>
        </div>
      </dl>

      <p className="profile-card__note">
        Your email address and sign-in details live in Account settings.
      </p>
    </ProfileCard>
  );
}

export default PersonalInformation;
