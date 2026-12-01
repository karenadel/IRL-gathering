import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import type { OrganizationType } from "../../onboarding/types/onboarding.types";

import type {
  Organization,
  UpdateOrganizationPayload,
} from "../types/organization.types";

import { ORGANIZATION_TYPES } from "../../onboarding/config/organizationTypes";

import "./OrganizationForm.css";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];
const LOGO_MAX_BYTES = 2 * 1024 * 1024;

interface OrganizationFormProps {
  organization: Organization;
  isSaving: boolean;
  isUpdatingLogo: boolean;
  logoError: string | null;
  fieldErrors: Record<string, string>;
  onSave: (data: UpdateOrganizationPayload) => Promise<boolean>;
  onUploadLogo: (file: File) => Promise<boolean>;
  onRemoveLogo: () => Promise<boolean>;
}

interface FormValues {
  organizationName: string;
  organizationType: OrganizationType | "";
  description: string;
  contactPhone: string;
  contactEmail: string;
}

function valuesFrom(organization: Organization): FormValues {
  return {
    organizationName: organization.organizationName,
    organizationType: organization.organizationType,
    description: organization.description ?? "",
    contactPhone: organization.contactPhone ?? "",
    contactEmail: organization.contactEmail ?? "",
  };
}

function OrganizationForm({
  organization,
  isSaving,
  isUpdatingLogo,
  logoError,
  fieldErrors,
  onSave,
  onUploadLogo,
  onRemoveLogo,
}: OrganizationFormProps) {
  const [values, setValues] = useState<FormValues>(() =>
    valuesFrom(organization)
  );

  const [errors, setErrors] = useState<Record<string, string>>({});

  const [isEditing, setIsEditing] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoPickError, setLogoPickError] = useState<string | null>(null);

  // Free the local preview URL when leaving the page.
  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  function replaceLogoPreview(next: string | null) {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = next;
    setLogoPreview(next);
  }

  function handleChange(field: keyof FormValues, value: string) {
    setValues((prev) => ({
      ...prev,
      [field]: value,
    }));

    setErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function validate(): boolean {
    const problems: Record<string, string> = {};

    if (!values.organizationName.trim()) {
      problems.organizationName = "Enter your organization's name.";
    }

    if (!values.organizationType) {
      problems.organizationType = "Choose an organization type.";
    }

    if (!values.description.trim()) {
      problems.description = "Tell students what your organization does.";
    }

    const phoneDigits = values.contactPhone
      .replace(/[\s-]/g, "")
      .replace(/^\+20/, "")
      .replace(/^0/, "");

    if (!/^1[0125]\d{8}$/.test(phoneDigits)) {
      problems.contactPhone =
        "Enter a valid Egyptian mobile number, e.g. +201012345678.";
    }

    if (!values.contactEmail.trim()) {
      problems.contactEmail = "Enter a contact email.";
    } else if (!EMAIL_PATTERN.test(values.contactEmail.trim())) {
      problems.contactEmail = "Enter a valid email address.";
    }

    setErrors(problems);

    return Object.keys(problems).length === 0;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!validate()) return;

    const phoneDigits = values.contactPhone
      .replace(/[\s-]/g, "")
      .replace(/^\+20/, "")
      .replace(/^0/, "");

    const payload: UpdateOrganizationPayload = {
      organizationName: values.organizationName.trim(),
      organizationType: values.organizationType as OrganizationType,
      description: values.description.trim() || null,
      contactPhone: `+20${phoneDigits}`,
      contactEmail: values.contactEmail.trim(),
    };

    const success = await onSave(payload);

    if (success) {
      setIsEditing(false);
      setValues({
        ...payload,
        description: payload.description ?? "",
        contactPhone: payload.contactPhone ?? "",
        contactEmail: payload.contactEmail ?? "",
      });
    }
  }

  function handleCancel() {
    setValues(valuesFrom(organization));
    setErrors({});
    setLogoPickError(null);
    replaceLogoPreview(null);
    setIsEditing(false);
  }

  async function handleLogoPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!LOGO_TYPES.includes(file.type)) {
      setLogoPickError("Use a PNG, JPG or WebP image.");
      return;
    }

    if (file.size > LOGO_MAX_BYTES) {
      setLogoPickError("Keep the logo under 2 MB.");
      return;
    }

    setLogoPickError(null);
    replaceLogoPreview(URL.createObjectURL(file));

    await onUploadLogo(file);

    // The uploaded URL (or the existing logo) is rendered from the API data.
    replaceLogoPreview(null);
  }

  async function handleRemoveLogo() {
    setLogoPickError(null);
    await onRemoveLogo();
    replaceLogoPreview(null);
  }

  const displayedLogo = logoPreview ?? organization.logoUrl;
  const logoBusy = isUpdatingLogo || isSaving;
  const selectedLogoError = logoPickError ?? logoError;

  return (
    <form className="organization-form" onSubmit={handleSubmit} noValidate>
      {/* ---------- page head ---------- */}
      <header className="organization-form__head">
        <div>
          <h1>
            Organization <em>information</em>
          </h1>
        </div>

        {!isEditing && (
          <button
            type="button"
            className="organization-form__edit"
            onClick={() => setIsEditing(true)}
          >
            Edit profile
          </button>
        )}
      </header>

      {/* ---------- identity ---------- */}
      <section className="organization-form__row" aria-labelledby="h-logo">
        <div className="organization-form__row-label">
          <h2 id="h-logo">Identity</h2>
        </div>

        <div className="organization-form__logo-block">
          <div
            className={`organization-form__logo${
              displayedLogo ? " organization-form__logo--image" : ""
            }`}
            aria-hidden="true"
          >
            {displayedLogo ? (
              <img src={displayedLogo} alt="" />
            ) : (
              <span>
                {organization.organizationName.trim()[0]?.toUpperCase() ?? "?"}
              </span>
            )}
          </div>

          <div>
            <strong>Organization logo</strong>
            <p>
              {displayedLogo
                ? "Your current organization logo."
                : "No logo has been uploaded yet."}
            </p>

            <div className="organization-form__logo-actions">
              <button
                type="button"
                className="organization-form__logo-upload"
                onClick={() => fileInputRef.current?.click()}
                disabled={!isEditing || logoBusy}
              >
                {isUpdatingLogo
                  ? "Uploading…"
                  : displayedLogo
                    ? "Change logo"
                    : "Upload logo"}
              </button>

              {displayedLogo && (
                <button
                  type="button"
                  className="organization-form__logo-remove"
                  onClick={() => void handleRemoveLogo()}
                  disabled={!isEditing || logoBusy}
                >
                  Remove
                </button>
              )}
            </div>

            {selectedLogoError ? (
              <span className="organization-form__error" role="alert">
                {selectedLogoError}
              </span>
            ) : (
              <p className="organization-form__logo-hint">
                PNG, JPG or WebP, up to 2 MB. Square works best.
              </p>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept={LOGO_TYPES.join(",")}
              hidden
              onChange={(event) => void handleLogoPick(event)}
              aria-label="Organization logo file"
            />
          </div>
        </div>
      </section>

      {/* ---------- about ---------- */}
      <section className="organization-form__row" aria-labelledby="h-about">
        <div className="organization-form__row-label">
          <h2 id="h-about">About</h2>
          <p>Shown on your public listing and every announcement.</p>
        </div>

        <div className="organization-form__grid">
          <div className="organization-form__field">
            <label htmlFor="organizationName">Organization name</label>

            <input
              id="organizationName"
              value={values.organizationName}
              disabled={!isEditing || isSaving}
              onChange={(e) => handleChange("organizationName", e.target.value)}
              aria-invalid={Boolean(
                errors.organizationName || fieldErrors.organizationName
              )}
            />

            {(errors.organizationName || fieldErrors.organizationName) && (
              <span className="organization-form__error">
                {errors.organizationName || fieldErrors.organizationName}
              </span>
            )}
          </div>

          <div className="organization-form__field">
            <label htmlFor="organizationType">Organization type</label>

            <select
              id="organizationType"
              value={values.organizationType}
              disabled={!isEditing || isSaving}
              onChange={(e) => handleChange("organizationType", e.target.value)}
              aria-invalid={Boolean(
                errors.organizationType || fieldErrors.organizationType
              )}
            >
              <option value="" disabled>
                Select organization type
              </option>

              {ORGANIZATION_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>

            {(errors.organizationType || fieldErrors.organizationType) && (
              <span className="organization-form__error">
                {errors.organizationType || fieldErrors.organizationType}
              </span>
            )}
          </div>

          <div className="organization-form__field organization-form__field--full">
            <label htmlFor="description">Description</label>

            <textarea
              id="description"
              rows={5}
              value={values.description}
              disabled={!isEditing || isSaving}
              onChange={(e) => handleChange("description", e.target.value)}
              aria-invalid={Boolean(
                errors.description || fieldErrors.description
              )}
            />

            {(errors.description || fieldErrors.description) && (
              <span className="organization-form__error">
                {errors.description || fieldErrors.description}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* ---------- contact ---------- */}
      <section
        className="organization-form__row organization-form__row--last"
        aria-labelledby="h-contact"
      >
        <div className="organization-form__row-label">
          <h2 id="h-contact">Contact</h2>
          <p>How students reach you about outings.</p>
        </div>

        <div className="organization-form__grid">
          <div className="organization-form__field">
            <label htmlFor="contactPhone">Contact phone</label>

            <input
              id="contactPhone"
              type="tel"
              value={values.contactPhone}
              disabled={!isEditing || isSaving}
              placeholder="+201012345678"
              onChange={(e) => handleChange("contactPhone", e.target.value)}
              aria-invalid={Boolean(
                errors.contactPhone || fieldErrors.contactPhone
              )}
            />

            {(errors.contactPhone || fieldErrors.contactPhone) && (
              <span className="organization-form__error">
                {errors.contactPhone || fieldErrors.contactPhone}
              </span>
            )}
          </div>

          <div className="organization-form__field">
            <label htmlFor="contactEmail">Contact email</label>

            <input
              id="contactEmail"
              type="email"
              value={values.contactEmail}
              disabled={!isEditing || isSaving}
              onChange={(e) => handleChange("contactEmail", e.target.value)}
              aria-invalid={Boolean(
                errors.contactEmail || fieldErrors.contactEmail
              )}
            />

            {(errors.contactEmail || fieldErrors.contactEmail) && (
              <span className="organization-form__error">
                {errors.contactEmail || fieldErrors.contactEmail}
              </span>
            )}
          </div>
        </div>
      </section>

      {isEditing && (
        <div className="organization-form__actions">
          <button
            type="button"
            className="organization-form__cancel"
            disabled={isSaving || isUpdatingLogo}
            onClick={handleCancel}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="organization-form__save"
            disabled={isSaving || isUpdatingLogo}
          >
            {isSaving ? "Saving..." : "Save changes"}
          </button>
        </div>
      )}
    </form>
  );
}

export default OrganizationForm;
