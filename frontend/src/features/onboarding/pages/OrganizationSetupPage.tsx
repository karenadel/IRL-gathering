import { useState, type FormEvent } from "react";
import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { createOrganizationProfile } from "../api/onboarding.api";
import FormField from "../components/FormField";
import OnboardingLayout from "../components/OnboardingLayout";
import { ORGANIZATION_TYPES } from "../config/organizationTypes";
import { useFinishStep } from "../hooks/useFinishStep";
import type { OrganizationType } from "../types/onboarding.types";
import "../../auth/components/AuthForm.css";
import "./OnboardingPages.css";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function OrganizationSetupPage() {
  const { user } = useAuth();
  const finishStep = useFinishStep();

  const [name, setName] = useState(user?.fullName ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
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
    try {
      await createOrganizationProfile({
        organizationName,
        organizationType: organizationType as OrganizationType,
        description,
        contactPhone: `+20${phoneDigits}`,
        contactEmail,
      });
    } catch (err) {
      const apiError = getApiError(err);
      setErrors(apiError.fieldErrors ?? {});
      setMessage(apiError.message);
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

        <button className="form-submit" type="submit" disabled={busy}>
          {busy ? "Please wait…" : "Create organization"}
        </button>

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
