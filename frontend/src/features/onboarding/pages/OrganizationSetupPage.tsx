import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { createOrganizationProfile } from "../api/onboarding.api";
import { uploadOrganizationLogo } from "../../organizer/api/organization.api";
import { AuthScene } from "../../../components/auth/AuthLayout";
import { ORGANIZATION_TYPES } from "../config/organizationTypes";
import { useFinishStep } from "../hooks/useFinishStep";
import type { OrganizationType } from "../types/onboarding.types";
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
    <>
      <AuthScene
        mode="signup"
        promo={{
          title: "Set up your organization.",
          body: "This is what students see on your events and offers. You can edit it later.",
        }}
      />

      <h1 className="auth-title">Your organization.</h1>
      <p className="auth-lead">
        Add your public details so students know who’s hosting.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        <div className="logo-picker">
          <div className="logo-picker__preview" aria-hidden="true">
            {logo ? <img src={logo.url} alt="" /> : (name.trim()[0] ?? "?").toUpperCase()}
          </div>
          <div className="logo-picker__meta">
            <div className="logo-picker__actions">
              <button
                type="button"
                className="auth-btn auth-btn--ghost logo-picker__btn"
                onClick={() => fileRef.current?.click()}
              >
                {logo ? "Change logo" : "Upload logo"}
              </button>
              {logo && (
                <button
                  type="button"
                  className="auth-link"
                  onClick={() => replaceLogo(null)}
                >
                  Remove
                </button>
              )}
            </div>
            {errors.logo ? (
              <p className="auth-error" role="alert">
                {errors.logo}
              </p>
            ) : (
              <p className="auth-hint">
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

        <fieldset
          disabled={profileCreated}
          style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
        >
          <div className="auth-field">
            <label className="auth-label" htmlFor="organizationName">
              Organization name
            </label>
            <input
              className="auth-input"
              id="organizationName"
              name="organizationName"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(errors.organizationName) || undefined}
            />
            {errors.organizationName && (
              <p className="auth-error" role="alert">
                {errors.organizationName}
              </p>
            )}
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="organizationType">
              Organization type
            </label>
            <select
              className="auth-input"
              id="organizationType"
              name="organizationType"
              defaultValue=""
              aria-invalid={Boolean(errors.organizationType) || undefined}
            >
              <option value="" disabled>
                Select
              </option>
              {ORGANIZATION_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
            {errors.organizationType && (
              <p className="auth-error" role="alert">
                {errors.organizationType}
              </p>
            )}
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="description">
              Description
            </label>
            <textarea
              className="auth-input"
              id="description"
              name="description"
              rows={3}
              aria-invalid={Boolean(errors.description) || undefined}
            />
            {errors.description && (
              <p className="auth-error" role="alert">
                {errors.description}
              </p>
            )}
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="contactPhone">
              Contact phone
            </label>
            <div className="auth-phone">
              <span className="auth-phone__prefix">+20</span>
              <input
                className="auth-input"
                id="contactPhone"
                name="contactPhone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="1012345678"
                maxLength={11}
                aria-invalid={Boolean(errors.contactPhone) || undefined}
              />
            </div>
            {errors.contactPhone && (
              <p className="auth-error" role="alert">
                {errors.contactPhone}
              </p>
            )}
          </div>

          <div className="auth-field">
            <label className="auth-label" htmlFor="contactEmail">
              Contact email
            </label>
            <input
              className="auth-input"
              id="contactEmail"
              name="contactEmail"
              type="email"
              autoComplete="email"
              defaultValue={user?.email ?? ""}
              aria-invalid={Boolean(errors.contactEmail) || undefined}
            />
            {errors.contactEmail ? (
              <p className="auth-error" role="alert">
                {errors.contactEmail}
              </p>
            ) : (
              <p className="auth-hint">Where students and admins can reach you.</p>
            )}
          </div>
        </fieldset>

        <div className="auth-stack-actions">
          <button className="auth-btn" type="submit" disabled={busy}>
            {busy
              ? "Please wait…"
              : profileCreated
                ? logo
                  ? "Retry logo upload"
                  : "Continue"
                : "Create organization"}
          </button>
          {profileCreated && (
            <button
              type="button"
              className="auth-btn auth-btn--ghost"
              disabled={busy}
              onClick={() => void finishStep()}
            >
              Continue without logo
            </button>
          )}
        </div>

        {message && (
          <p className="auth-alert" role="alert">
            {message}
          </p>
        )}
      </form>
    </>
  );
}

export default OrganizationSetupPage;
