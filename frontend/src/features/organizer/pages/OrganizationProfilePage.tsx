import useOrganization from "../hooks/useOrganization";
import OrganizationForm from "../components/OrganizationForm";

import { ErrorState, LoadingState } from "../../../shared/components/PageState";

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

  if (isLoading) {
    return <LoadingState message="Loading organization profile…" />;
  }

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

      <OrganizationForm
        organization={organization}
        isSaving={isSaving}
        isUpdatingLogo={isUpdatingLogo}
        logoError={logoError}
        fieldErrors={fieldErrors}
        onSave={saveOrganization}
        onUploadLogo={uploadLogo}
        onRemoveLogo={removeLogo}
      />
    </section>
  );
}

export default OrganizationProfilePage;
