import { useState, type FormEvent } from "react";

import type {
  AccountState,
  CurrentUser,
  Gender,
  UserRole,
} from "../../auth/types/auth.types";
import type {
  OwnProfile,
  OwnProfileUpdate,
} from "../../profile/types/profile.types";

import ProfileAvatar from "../../../shared/components/ProfileAvatar";

import "./OrganizationForm.css";

const CONTACT_PATTERN = /^\+?[0-9][0-9 ()-]{6,38}$/;

const GENDERS: { value: Gender; label: string }[] = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
];

const ROLE_LABELS: Record<UserRole, string> = {
  student: "Student",
  organizer: "Organizer",
  moderator: "Moderator",
  administrator: "Administrator",
};

const ACCOUNT_STATE_LABELS: Record<AccountState, string> = {
  active: "Active",
  suspended: "Suspended",
  banned: "Banned",
  deactivated: "Deactivated",
};

interface OrganizerAccountFormProps {
  profile: OwnProfile;
  user: CurrentUser | null;
  isSaving: boolean;
  fieldErrors: Record<string, string>;
  onSave: (data: OwnProfileUpdate) => Promise<boolean>;
}

interface FormValues {
  fullName: string;
  gender: Gender;
  contact: string;
}

function valuesFrom(profile: OwnProfile): FormValues {
  return {
    fullName: profile.fullName,
    gender: profile.gender,
    contact: profile.contact,
  };
}

function OrganizerAccountForm({
  profile,
  user,
  isSaving,
  fieldErrors,
  onSave,
}: OrganizerAccountFormProps) {
  const [values, setValues] = useState<FormValues>(() => valuesFrom(profile));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isEditing, setIsEditing] = useState(false);

  function handleChange<K extends keyof FormValues>(
    field: K,
    value: FormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));

    setErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function validate(): boolean {
    const problems: Record<string, string> = {};
    const fullName = values.fullName.trim();

    if (fullName.length < 2 || fullName.length > 150) {
      problems.fullName = "Enter your full name (2–150 characters).";
    }

    if (!CONTACT_PATTERN.test(values.contact.trim())) {
      problems.contact = "Enter a valid phone number, e.g. +201012345678.";
    }

    setErrors(problems);

    return Object.keys(problems).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!validate()) return;

    const payload: OwnProfileUpdate = {
      fullName: values.fullName.trim().replace(/\s+/g, " "),
      gender: values.gender,
      contact: values.contact.trim(),
    };

    const success = await onSave(payload);

    if (success) {
      setValues(payload);
      setIsEditing(false);
    }
  }

  function handleCancel() {
    setValues(valuesFrom(profile));
    setErrors({});
    setIsEditing(false);
  }

  const fieldsDisabled = !isEditing || isSaving;

  return (
    <form className="organization-form" onSubmit={handleSubmit} noValidate>
      {/* ---------- page head ---------- */}
      <header className="organization-form__head">
        <div>
          <h1>
            Account <em>profile</em>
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

      {/* ---------- photo ---------- */}
      <section
        className="organization-form__row"
        aria-labelledby="h-account-photo"
      >
        <div className="organization-form__row-label">
          <h2 id="h-account-photo">Photo</h2>
        </div>

        <div className="organization-form__logo-block">
          <ProfileAvatar
            name={profile.fullName}
            className="organizer-account__photo"
          />

          <div>
            <strong>Profile photo</strong>
            <p>
              Profile photo uploads aren't available yet. Your initials are
              shown for now.
            </p>
          </div>
        </div>
      </section>

      {/* ---------- account ---------- */}
      <section
        className="organization-form__row"
        aria-labelledby="h-account-details"
      >
        <div className="organization-form__row-label">
          <h2 id="h-account-details">Account</h2>
          <p>The login details tied to this organizer account.</p>
        </div>

        <div className="organization-form__grid">
          <div className="organization-form__field">
            <label htmlFor="fullName">Full name</label>

            <input
              id="fullName"
              value={values.fullName}
              disabled={fieldsDisabled}
              onChange={(event) =>
                handleChange("fullName", event.target.value)
              }
              aria-invalid={Boolean(errors.fullName || fieldErrors.fullName)}
            />

            {(errors.fullName || fieldErrors.fullName) && (
              <span className="organization-form__error">
                {errors.fullName || fieldErrors.fullName}
              </span>
            )}
          </div>

          <div className="organization-form__field">
            <label htmlFor="accountEmail">
              Email
              <span className="organization-form__readonly">Read only</span>
            </label>

            <input
              id="accountEmail"
              type="email"
              value={profile.email}
              disabled
              readOnly
            />
          </div>

          <div className="organization-form__field">
            <label htmlFor="accountType">
              Account type
              <span className="organization-form__readonly">Read only</span>
            </label>

            <input
              id="accountType"
              value={ROLE_LABELS[profile.role]}
              disabled
              readOnly
            />
          </div>

          <div className="organization-form__field">
            <label htmlFor="accountStatus">
              Account status
              <span className="organization-form__readonly">Read only</span>
            </label>

            <input
              id="accountStatus"
              value={
                user ? ACCOUNT_STATE_LABELS[user.accountState] : "Unavailable"
              }
              disabled
              readOnly
            />
          </div>

          <div className="organization-form__field">
            <label htmlFor="emailVerification">
              Email verification
              <span className="organization-form__readonly">Read only</span>
            </label>

            <input
              id="emailVerification"
              value={
                user
                  ? user.emailVerified
                    ? "Verified"
                    : "Not verified"
                  : "Unavailable"
              }
              disabled
              readOnly
            />
          </div>
        </div>
      </section>

      {/* ---------- contact ---------- */}
      <section
        className="organization-form__row organization-form__row--last"
        aria-labelledby="h-account-contact"
      >
        <div className="organization-form__row-label">
          <h2 id="h-account-contact">Contact</h2>
          <p>How other members can reach you.</p>
        </div>

        <div className="organization-form__grid">
          <div className="organization-form__field">
            <label htmlFor="contact">Contact phone</label>

            <input
              id="contact"
              type="tel"
              value={values.contact}
              disabled={fieldsDisabled}
              placeholder="+201012345678"
              onChange={(event) => handleChange("contact", event.target.value)}
              aria-invalid={Boolean(errors.contact || fieldErrors.contact)}
            />

            {(errors.contact || fieldErrors.contact) && (
              <span className="organization-form__error">
                {errors.contact || fieldErrors.contact}
              </span>
            )}
          </div>

          <div className="organization-form__field">
            <label htmlFor="gender">Gender</label>

            <select
              id="gender"
              value={values.gender}
              disabled={fieldsDisabled}
              onChange={(event) =>
                handleChange("gender", event.target.value as Gender)
              }
              aria-invalid={Boolean(errors.gender || fieldErrors.gender)}
            >
              {GENDERS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            {(errors.gender || fieldErrors.gender) && (
              <span className="organization-form__error">
                {errors.gender || fieldErrors.gender}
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
            disabled={isSaving}
            onClick={handleCancel}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="organization-form__save"
            disabled={isSaving}
          >
            {isSaving ? "Saving..." : "Save changes"}
          </button>
        </div>
      )}
    </form>
  );
}

export default OrganizerAccountForm;
