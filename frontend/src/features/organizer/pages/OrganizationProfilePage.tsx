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
      <div className="organization-profile__state">
        <div className="organization-profile__spinner" />
        <p>Loading organization profile...</p>
      </div>
    );
  }

  if (!organization) {
    return (
      <div className="organization-profile__state organization-profile__state--error">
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
      <div className="organization-profile__heading">
        <div>
          <span className="organization-profile__eyebrow">
            ORGANIZER WORKSPACE
          </span>

          <h1>Organization Profile</h1>

          <p>
            Keep your organization's information up to date so students can
            learn more about you.
          </p>
        </div>
      </div>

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