import useOrganization from "../hooks/useOrganization";
import OrganizationForm from "../components/OrganizationForm";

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
    return (
      <div className="organization-profile organization-profile__state" role="status">
        <div className="organization-profile__spinner" />
        <p>Loading organization profile...</p>
      </div>
    );
  }

  if (!organization) {
    return (
      <div className="organization-profile organization-profile__state organization-profile__state--error">
        <h3>Couldn't load your organization</h3>

        <p>{error || "Something went wrong while loading your profile."}</p>

        <button type="button" onClick={() => void refetch()}>
          Try again
        </button>
      </div>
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