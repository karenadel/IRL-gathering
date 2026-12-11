import { Link } from "react-router-dom";

import { ORGANIZATION_TYPES } from "../../onboarding/config/organizationTypes";
import { ApprovalBadge, StatusBadge } from "../../admin/components/StatusBadge";
import { getInitials } from "../../../shared/utils/initials";
import {
  ROLE_PRESENTATION,
  academicYearLabel,
} from "../config/profilePresentation";
import type {
  OwnProfile,
  ProfileAccountSummary,
  ProfileExtras,
} from "../types/profile.types";
import ProfileCard from "./ProfileCard";
import ProfileIcon from "./ProfileIcon";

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
  extrasError,
}: Omit<RoleDetailsProps, "preview">) {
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
      </div>

      {extrasError ? (
        <p className="profile-inline-error" role="status">
          {extrasError}
        </p>
      ) : extras.interests.length > 0 ? (
        <ul className="profile-chips" aria-label="Selected interests">
          {extras.interests.map((interest) => (
            <li key={interest.id} className="profile-chip">
              <span className="profile-chip__dot" aria-hidden="true" />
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

function ModeratorDetails({
  account,
  preview,
}: Pick<RoleDetailsProps, "account" | "preview">) {
  const role = ROLE_PRESENTATION.moderator;

  return (
    <ProfileCard
      icon="shield"
      title="Moderator access"
      description="Community tools and approval status tied to your account."
    >
      <dl className="profile-facts profile-facts--two">
        <div className="profile-fact">
          <dt>Approval status</dt>
          <dd>
            {account.moderatorApprovalStatus ? (
              <ApprovalBadge status={account.moderatorApprovalStatus} />
            ) : (
              <span className="profile-muted">Not available</span>
            )}
          </dd>
        </div>

        <div className="profile-fact">
          <dt>Workspace</dt>
          <dd>{role.workspaceLabel}</dd>
        </div>
      </dl>

      <p className="profile-card__note">{role.capabilities}</p>

      <Link
        className="profile-inline-link"
        to={preview ? role.previewWorkspacePath : role.workspacePath}
      >
        Open moderator workspace
        <ProfileIcon name="arrow" size={14} />
      </Link>
    </ProfileCard>
  );
}

function AdministratorDetails({ preview }: Pick<RoleDetailsProps, "preview">) {
  const role = ROLE_PRESENTATION.administrator;

  return (
    <ProfileCard
      icon="shield"
      title="Administrator access"
      description="Platform-wide tools available to your account."
    >
      <dl className="profile-facts profile-facts--two">
        <div className="profile-fact">
          <dt>Access level</dt>
          <dd>{role.label}</dd>
        </div>

        <div className="profile-fact">
          <dt>Workspace</dt>
          <dd>{role.workspaceLabel}</dd>
        </div>
      </dl>

      <p className="profile-card__note">{role.capabilities}</p>

      <Link
        className="profile-inline-link"
        to={preview ? role.previewWorkspacePath : role.workspacePath}
      >
        Open admin workspace
        <ProfileIcon name="arrow" size={14} />
      </Link>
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

    case "moderator":
      return <ModeratorDetails account={account} preview={preview} />;

    case "administrator":
      return <AdministratorDetails preview={preview} />;

    default:
      return null;
  }
}

export default RoleDetails;
