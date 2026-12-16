import { useId, useState, type FormEvent } from "react";

import Modal from "../../admin/components/Modal";
import type { Gender } from "../../auth/types/auth.types";
import {
  ACADEMIC_YEAR_OPTIONS,
  GENDER_OPTIONS,
  ROLE_PRESENTATION,
} from "../config/profilePresentation";
import type {
  OwnProfile,
  OwnProfileUpdate,
  ProfileSaveResult,
} from "../types/profile.types";

import "../../admin/components/admin-ui.css";

const CONTACT_PATTERN = /^\+?[0-9][0-9 ()-]{6,38}$/;

interface EditProfileModalProps {
  profile: OwnProfile;
  onClose: () => void;
  onSave: (update: OwnProfileUpdate) => Promise<ProfileSaveResult>;
}

interface FormValues {
  fullName: string;
  gender: Gender;
  contact: string;
  academicYear: number;
}

function EditProfileModal({
  profile,
  onClose,
  onSave,
}: EditProfileModalProps) {
  const formId = useId();

  const [values, setValues] = useState<FormValues>(() => ({
    fullName: profile.fullName,
    gender: profile.gender,
    contact: profile.contact,
    academicYear: profile.academicYear ?? 1,
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const isStudent = profile.role === "student";

  function update<K extends keyof FormValues>(
    field: K,
    value: FormValues[K]
  ) {
    setValues((previous) => ({ ...previous, [field]: value }));

    setErrors((previous) => {
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  function validate(): boolean {
    const problems: Record<string, string> = {};
    const fullName = values.fullName.trim().replace(/\s+/g, " ");
    const contact = values.contact.trim();

    if (fullName.length < 2 || fullName.length > 150) {
      problems.fullName = "Enter your full name (2–150 characters).";
    }

    if (!CONTACT_PATTERN.test(contact)) {
      problems.contact =
        "Enter a valid phone number, for example +201012345678.";
    }

    if (values.gender !== "male" && values.gender !== "female") {
      problems.gender = "Select a gender.";
    }

    setErrors(problems);

    return Object.keys(problems).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving || !validate()) return;

    const payload: OwnProfileUpdate = {
      fullName: values.fullName.trim().replace(/\s+/g, " "),
      gender: values.gender,
      contact: values.contact.trim(),
    };

    if (isStudent) payload.academicYear = values.academicYear;

    setIsSaving(true);
    setServerError(null);
    setErrors({});

    const result = await onSave(payload);

    if (result.ok) {
      onClose();
      return;
    }

    setServerError(
      result.message ?? "We couldn't save your profile. Please try again."
    );
    setErrors(result.fieldErrors ?? {});
    setIsSaving(false);
  }

  function handleClose() {
    if (!isSaving) onClose();
  }

  return (
    <Modal
      title="Edit profile"
      description="Update the details other members and organizers see."
      size="lg"
      onClose={handleClose}
      footer={
        <>
          <button
            type="button"
            className="admin-button"
            onClick={handleClose}
            disabled={isSaving}
          >
            Cancel
          </button>

          <button
            type="submit"
            form={formId}
            className="admin-button admin-button--primary"
            disabled={isSaving}
          >
            {isSaving ? "Saving…" : "Save changes"}
          </button>
        </>
      }
    >
      <form
        id={formId}
        className="profile-form"
        onSubmit={handleSubmit}
        noValidate
      >
        {serverError && (
          <div
            className="admin-notice admin-notice--error"
            role="alert"
          >
            {serverError}
          </div>
        )}

        <div className="profile-form__grid">
          <label className="admin-field profile-form__field--full">
            <span>Full name</span>
            <input
              value={values.fullName}
              onChange={(event) => update("fullName", event.target.value)}
              autoComplete="name"
              aria-invalid={Boolean(errors.fullName)}
              aria-describedby={errors.fullName ? `${formId}-name` : undefined}
              disabled={isSaving}
            />
            {errors.fullName && (
              <small
                id={`${formId}-name`}
                className="profile-field__error"
              >
                {errors.fullName}
              </small>
            )}
          </label>

          <label className="admin-field">
            <span>Gender</span>
            <select
              value={values.gender}
              onChange={(event) =>
                update("gender", event.target.value as Gender)
              }
              aria-invalid={Boolean(errors.gender)}
              disabled={isSaving}
            >
              {values.gender !== "male" && values.gender !== "female" && (
                <option value={values.gender} disabled>
                  Select a gender
                </option>
              )}
              {GENDER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {errors.gender && (
              <small className="profile-field__error">{errors.gender}</small>
            )}
          </label>

          <label className="admin-field">
            <span>Contact number</span>
            <input
              type="tel"
              value={values.contact}
              onChange={(event) => update("contact", event.target.value)}
              placeholder="+201012345678"
              autoComplete="tel"
              aria-invalid={Boolean(errors.contact)}
              aria-describedby={
                errors.contact ? `${formId}-contact` : undefined
              }
              disabled={isSaving}
            />
            {errors.contact && (
              <small
                id={`${formId}-contact`}
                className="profile-field__error"
              >
                {errors.contact}
              </small>
            )}
          </label>

          {isStudent && (
            <label className="admin-field">
              <span>Academic year</span>
              <select
                value={values.academicYear}
                onChange={(event) =>
                  update("academicYear", Number(event.target.value))
                }
                disabled={isSaving}
              >
                {ACADEMIC_YEAR_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {errors.academicYear && (
                <small className="profile-field__error">
                  {errors.academicYear}
                </small>
              )}
            </label>
          )}

          <label className="admin-field">
            <span>
              Email
              <em className="profile-form__readonly">Read only</em>
            </span>
            <input value={profile.email} disabled readOnly />
          </label>

          <label className="admin-field">
            <span>
              Account type
              <em className="profile-form__readonly">Read only</em>
            </span>
            <input
              value={ROLE_PRESENTATION[profile.role].label}
              disabled
              readOnly
            />
          </label>
        </div>

        <p className="profile-form__hint">
          Your email address and account type can't be changed here. Contact
          support if either needs to be updated.
        </p>
      </form>
    </Modal>
  );
}

export default EditProfileModal;
