import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { createOrganizationProfile } from "../api/onboarding.api";
import { uploadOrganizationLogo } from "../../organizer/api/organization.api";
import FormField from "../components/FormField";
import OnboardingLayout from "../components/OnboardingLayout";
import { ORGANIZATION_TYPES } from "../config/organizationTypes";
import { useFinishStep } from "../hooks/useFinishStep";
import type { OrganizationType } from "../types/onboarding.types";
import "../../auth/components/AuthForm.css";
import "./OnboardingPages.css";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];
const LOGO_MAX_MB = 2;

function OrganizationSetupPage() {
  const { user } = useAuth();
  const finishStep = useFinishStep();

  const fileRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<string | null>(null);

  // The name is controlled so the logo placeholder can show its first letter.
  const [name, setName] = useState(user?.fullName ?? "");
  const [logo, setLogo] = useState<{ file: File; url: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [profileCreated, setProfileCreated] = useState(false);

  // Free the preview URL when leaving the page.
  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  function replaceLogo(next: { file: File; url: string } | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = next?.url ?? null;
    setLogo(next);
  }

  function handleLogoPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // lets the same file be picked again later
    if (!file) return;

    if (!LOGO_TYPES.includes(file.type)) {
      setErrors((prev) => ({ ...prev, logo: "Use a PNG, JPG or WebP image." }));
      return;
    }
    if (file.size > LOGO_MAX_MB * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, logo: `Keep the logo under ${LOGO_MAX_MB} MB.` }));
      return;
    }

    setErrors((prev) => {
      const next = { ...prev };
      delete next.logo;
      return next;
    });
    replaceLogo({ file, url: URL.createObjectURL(file) });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;

    // A failed upload must not repeat POST /organizations/me (which would 409).
    if (profileCreated) {
      setBusy(true);
      setMessage(null);
      try {
        if (logo) await uploadOrganizationLogo(logo.file);
        await finishStep();
      } catch (err) {
        setMessage(`Logo upload failed. Retry, or continue without it. ${getApiError(err).message}`);
      } finally {
        setBusy(false);
      }
      return;
    }

    const form = new FormData(e.currentTarget);
    const get = (key: string) => String(form.get(key) ?? "").trim();

    const organizationName = get("organizationName");
    const organizationType = get("organizationType") as OrganizationType | "";
    const description = get("description");
    const contactEmail = get("contactEmail");
    // Same Egyptian mobile format as student signup: +20 then 10 digits.
    const phoneDigits = get("contactPhone").replace(/[\s-]/g, "").replace(/^0/, "");

    setMessage(null);

    const problems: Record<string, string> = {};
    if (!organizationName) problems.organizationName = "Enter your organization’s name.";
    if (!organizationType) problems.organizationType = "Choose a type.";
    if (!description) problems.description = "Tell students what you do.";
    if (!/^1[0125]\d{8}$/.test(phoneDigits)) {
      problems.contactPhone = "Enter a valid Egyptian mobile number, e.g. 1012345678.";
    }
    if (!contactEmail) problems.contactEmail = "Enter a contact email.";
    else if (!EMAIL_PATTERN.test(contactEmail)) problems.contactEmail = "Enter a valid email address.";
    if (errors.logo) problems.logo = errors.logo;

    setErrors(problems);
    if (Object.keys(problems).length > 0) {
      requestAnimationFrame(() => {
        e.currentTarget
          .querySelector<HTMLElement>('[aria-invalid="true"]')
          ?.focus();
      });
      return;
    }

    setBusy(true);
    let created = false;
    try {
      await createOrganizationProfile({
        organizationName,
        organizationType: organizationType as OrganizationType,
        description,
        contactPhone: `+20${phoneDigits}`,
        contactEmail,
      });
      created = true;
      setProfileCreated(true);
      if (logo) await uploadOrganizationLogo(logo.file);
    } catch (err) {
      const apiError = getApiError(err);
      setErrors(apiError.fieldErrors ?? {});
      setMessage(
        created
          ? `Organization created, but logo upload failed. Retry, or continue without it. ${apiError.message}`
          : apiError.message
      );
      setBusy(false);
      return;
    }
    // Created. The guards take it from here.
    await finishStep();
  }

  return (
    <OnboardingLayout
      title="Set up your organization."
      intro="This is what students see on your events and offers. You can edit it later."
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="logo-picker">
          <div className="logo-picker__preview" aria-hidden="true">
            {logo ? <img src={logo.url} alt="" /> : (name.trim()[0] ?? "?").toUpperCase()}
          </div>
          <div>
            <div className="logo-picker__actions">
              <button
                type="button"
                className="form-secondary"
                onClick={() => fileRef.current?.click()}
              >
                {logo ? "Change logo" : "Upload logo"}
              </button>
              {logo && (
                <button type="button" className="link" onClick={() => replaceLogo(null)}>
                  Remove
                </button>
              )}
            </div>
            {errors.logo ? (
              <p className="form-field__error" role="alert">
                {errors.logo}
              </p>
            ) : (
              <p className="form-field__hint">
                Optional. PNG, JPG or WebP, up to {LOGO_MAX_MB} MB. Square works best.
              </p>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept={LOGO_TYPES.join(",")}
            hidden
            onChange={handleLogoPick}
            aria-label="Logo file"
          />
        </div>

        <fieldset disabled={profileCreated} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
          <FormField id="organizationName" label="Organization name" error={errors.organizationName}>
            <input
              id="organizationName"
              name="organizationName"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </FormField>

          <FormField id="organizationType" label="Organization type" error={errors.organizationType}>
            <select id="organizationType" name="organizationType" defaultValue="">
              <option value="" disabled>
                Select
              </option>
              {ORGANIZATION_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="description" label="Description" error={errors.description}>
            <textarea id="description" name="description" rows={4} />
          </FormField>

          <FormField id="contactPhone" label="Contact phone" error={errors.contactPhone}>
            <div className="phone-input">
              <span className="phone-input__prefix">+20</span>
              <input
                id="contactPhone"
                name="contactPhone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="1012345678"
                maxLength={11}
              />
            </div>
          </FormField>

          <FormField
            id="contactEmail"
            label="Contact email"
            error={errors.contactEmail}
            hint="Where students and admins can reach you."
          >
            <input
              id="contactEmail"
              name="contactEmail"
              type="email"
              autoComplete="email"
              defaultValue={user?.email ?? ""}
            />
          </FormField>
        </fieldset>

        <button className="form-submit" type="submit" disabled={busy}>
          {busy ? "Please wait…" : profileCreated ? (logo ? "Retry logo upload" : "Continue") : "Create organization"}
        </button>
        {profileCreated && (
          <button type="button" className="form-secondary" disabled={busy} onClick={() => void finishStep()}>
            Continue without logo
          </button>
        )}

        {message && (
          <p className="form-message form-message--err" role="alert">
            {message}
          </p>
        )}
      </form>
    </OnboardingLayout>
  );
}

export default OrganizationSetupPage;
