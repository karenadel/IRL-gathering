import { Link } from "react-router-dom";
import { interestEmoji } from "../../interests/utils/interestCategoryEmoji";

import { ORGANIZATION_TYPES } from "../../onboarding/config/organizationTypes";
import { StatusBadge } from "../../admin/components/StatusBadge";
import { getInitials } from "../../../shared/utils/initials";
import { academicYearLabel } from "../config/profilePresentation";
import type {
  OwnProfile,
  ProfileAccountSummary,
  ProfileExtras,
} from "../types/profile.types";
import ProfileCard from "./ProfileCard";
import ProfileIcon from "./ProfileIcon";
import { InterestIcon } from "../../interests/utils/interestIcons.tsx";

interface RoleDetailsProps {
  profile: OwnProfile;
  account: ProfileAccountSummary;
  extras: ProfileExtras;
  preview: boolean;
  extrasError?: string | null;
}

function StudentDetails({
  profile,
  account,
  extras,
  preview,
  extrasError,
}: Pick<RoleDetailsProps, "profile" | "account" | "extras" | "preview" | "extrasError">) {
  return (
    <ProfileCard
      icon="compass"
      title="Student details"
      description="What you're studying and the things you're into."
    >
      <dl className="profile-facts profile-facts--two">
        <div className="profile-fact">
          <dt>Academic year</dt>
          <dd>{academicYearLabel(profile.academicYear)}</dd>
        </div>

        <div className="profile-fact">
          <dt>Account setup</dt>
          <dd>
            <StatusBadge
              tone={account.onboardingComplete ? "success" : "warning"}
            >
              {account.onboardingComplete ? "Completed" : "In progress"}
            </StatusBadge>
          </dd>
        </div>
      </dl>

      <div className="profile-subhead">
        <h3>Interests</h3>
        <span>{extras.interests.length} selected</span>
        {!preview && (
          <Link
            to="/student/interests"
            style={{
              marginLeft: "auto",
              fontSize: 13,
              fontWeight: 600,
              color: "#783b59",
              textDecoration: "underline",
              textUnderlineOffset: "3px",
            }}
          >
            Edit your world
          </Link>
        )}
      </div>

      {extrasError ? (
        <p className="profile-inline-error" role="status">
          {extrasError}
        </p>
      ) : extras.interests.length > 0 ? (
        <ul className="profile-chips" aria-label="Selected interests">
          {extras.interests.map((interest) => (
            <li key={interest.id} className="profile-chip">
              {interest.icon ? (
                <span aria-hidden="true">
                  {interestEmoji(interest.name, interest.category, interest.icon)}
                </span>
              ) : (
                <InterestIcon
                  id={interest.id}
                  name={interest.name}
                  category={interest.category}
                  size={14}
                />
              )}
              {interest.name}
              {interest.category && (
                <small>{interest.category}</small>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="profile-empty">
          No interests selected yet. Pick a few during onboarding to help IRL
          shape better recommendations.
        </p>
      )}
    </ProfileCard>
  );
}

function OrganizerDetails({
  extras,
  preview,
  extrasError,
}: Pick<RoleDetailsProps, "extras" | "preview" | "extrasError">) {
  if (extrasError) {
    return (
      <ProfileCard
        icon="building"
        title="Organization"
        description="The public profile students see when you host."
      >
        <p className="profile-inline-error" role="status">
          {extrasError}
        </p>
        <p className="profile-card__note">
          Refresh the page to try loading your organization again.
        </p>
      </ProfileCard>
    );
  }

  const { organization } = extras;

  if (!organization) {
    return (
      <ProfileCard
        icon="building"
        title="Organization"
        description="The public profile students see when you host."
      >
        <div className="profile-empty-state">
          <span className="profile-empty-state__icon" aria-hidden="true">
            <ProfileIcon name="building" size={22} />
          </span>
          <div>
            <h3>No organization profile yet</h3>
            <p>
              Set up your organization to add a logo, description, and contact
              details.
            </p>
            <Link
              className="profile-inline-link"
              to={
                preview
                  ? "/preview/organizer/organization"
                  : "/organizer/organization"
              }
            >
              Set up organization
              <ProfileIcon name="arrow" size={14} />
            </Link>
          </div>
        </div>
      </ProfileCard>
    );
  }

  const typeLabel =
    ORGANIZATION_TYPES.find(
      (type) => type.value === organization.organizationType
    )?.label ?? organization.organizationType;

  return (
    <ProfileCard
      icon="building"
      title="Organization"
      description="The public profile students see when you host."
      action={
        <Link
          className="profile-inline-link"
          to={
            preview
              ? "/preview/organizer/organization"
              : "/organizer/organization"
          }
        >
          Manage
          <ProfileIcon name="arrow" size={14} />
        </Link>
      }
    >
      <div className="profile-org">
        <span className="profile-org__logo" aria-hidden="true">
          {organization.logoUrl ? (
            <img src={organization.logoUrl} alt="" />
          ) : (
            <span>{getInitials(organization.organizationName, "IR")}</span>
          )}
        </span>

        <div className="profile-org__identity">
          <h3>{organization.organizationName}</h3>
          <span className="profile-org__type">{typeLabel}</span>
        </div>
      </div>

      {organization.description && (
        <p className="profile-org__description">
          {organization.description}
        </p>
      )}

      <dl className="profile-facts profile-facts--two profile-org__facts">
        <div className="profile-fact">
          <dt>Contact email</dt>
          <dd>{organization.contactEmail || "Not provided"}</dd>
        </div>

        <div className="profile-fact">
          <dt>Contact phone</dt>
          <dd>{organization.contactPhone || "Not provided"}</dd>
        </div>
      </dl>
    </ProfileCard>
  );
}

function RoleDetails({
  profile,
  account,
  extras,
  preview,
  extrasError,
}: RoleDetailsProps) {
  switch (profile.role) {
    case "student":
      return (
        <StudentDetails
          profile={profile}
          account={account}
          extras={extras}
          preview={preview}
          extrasError={extrasError}
        />
      );

    case "organizer":
      return (
        <OrganizerDetails
          extras={extras}
          preview={preview}
          extrasError={extrasError}
        />
      );

    default:
      return null;
  }
}

export default RoleDetails;
