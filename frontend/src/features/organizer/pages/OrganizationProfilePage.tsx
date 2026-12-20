import { OrganizationProfileSkeleton } from "../../../shared/components/ContentSkeletons";
import useOrganization from "../hooks/useOrganization";
import useAnnouncements from "../hooks/useAnnouncements";
import OrganizationForm from "../components/OrganizationForm";

import { ErrorState } from "../../../shared/components/PageState";

import "./OrganizationProfilePage.css";

function OrganizationProfilePage() {
  const {
    organization,
    isLoading,
    isSaving,
    isUpdatingLogo,
    error,
    logoError,
    fieldErrors,
    saveOrganization,
    uploadLogo,
    removeLogo,
    refetch,
  } = useOrganization();

  const {
    announcements,
    isLoading: announcementsLoading,
    error: announcementsError,
  } = useAnnouncements();

  if (isLoading) return <OrganizationProfileSkeleton />;

  if (!organization) {
    return (
      <ErrorState
        title="Couldn't load your organization"
        message={error || "Something went wrong while loading your profile."}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <section className="organization-profile">
      {error && (
        <div className="organization-profile__error" role="alert">
          {error}
        </div>
      )}

      {announcementsError && !announcementsLoading && (
        <div className="organization-profile__error" role="alert">
          {announcementsError}
        </div>
      )}

      <OrganizationForm
        organization={organization}
        isSaving={isSaving}
        isUpdatingLogo={isUpdatingLogo}
        logoError={logoError}
        fieldErrors={fieldErrors}
        onSave={saveOrganization}
        onUploadLogo={uploadLogo}
        onRemoveLogo={removeLogo}
        announcements={announcements}
        announcementsLoading={announcementsLoading}
      />
    </section>
  );
}

export default OrganizationProfilePage;
