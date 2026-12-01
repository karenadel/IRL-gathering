import useOrganization from "../hooks/useOrganization";
import OrganizationForm from "../components/OrganizationForm";

import { ErrorState, LoadingState } from "../../../shared/components/PageState";

import "./OrganizationProfilePage.css";

function OrganizationProfilePage() {
  const {
    organization,
    isLoading,
    isSaving,
    error,
    fieldErrors,
    saveOrganization,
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
        fieldErrors={fieldErrors}
        onSave={saveOrganization}
      />
    </section>
  );
}

export default OrganizationProfilePage;
