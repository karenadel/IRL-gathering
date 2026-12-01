import { useState, type FormEvent } from "react";

import type {
  Announcement,
  AnnouncementPayload,
} from "../types/announcement.types";

import {
  isoToLocalDateTime,
  localDateTimeToIso,
} from "../utils/announcementDates";

import "./AnnouncementForm.css";

interface AnnouncementFormProps {
  mode: "create" | "edit";
  initialAnnouncement?: Announcement | null;
  isSaving: boolean;
  fieldErrors: Record<string, string>;
  canPublish: boolean;
  onSave: (payload: AnnouncementPayload) => Promise<boolean>;
  onPublish: (payload: AnnouncementPayload) => Promise<boolean>;
  onCancel: () => void;
}

interface FormValues {
  title: string;
  description: string;
  category: string;
  locationOrLink: string;
  offerDetails: string;
  promoCode: string;
  registrationLink: string;
  publishStartAt: string;
  publishEndAt: string;
}

type ActiveAction = "save" | "publish" | null;

const EMPTY_VALUES: FormValues = {
  title: "",
  description: "",
  category: "",
  locationOrLink: "",
  offerDetails: "",
  promoCode: "",
  registrationLink: "",
  publishStartAt: "",
  publishEndAt: "",
};

function valuesFromAnnouncement(
  announcement: Announcement | null | undefined
): FormValues {
  if (!announcement) return EMPTY_VALUES;

  return {
    title: announcement.title,
    description: announcement.description,
    category: announcement.category,
    locationOrLink: announcement.locationOrLink ?? "",
    offerDetails: announcement.offerDetails ?? "",
    promoCode: announcement.promoCode ?? "",
    registrationLink: announcement.registrationLink ?? "",
    publishStartAt: isoToLocalDateTime(announcement.publishStartAt),
    publishEndAt: isoToLocalDateTime(announcement.publishEndAt),
  };
}

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function looksLikeUrl(value: string): boolean {
  return /^(https?:\/\/|www\.)/i.test(value) || value.includes("://");
}

function AnnouncementForm({
  mode,
  initialAnnouncement,
  isSaving,
  fieldErrors,
  canPublish,
  onSave,
  onPublish,
  onCancel,
}: AnnouncementFormProps) {
  const [values, setValues] = useState<FormValues>(() =>
    valuesFromAnnouncement(initialAnnouncement)
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [activeAction, setActiveAction] = useState<ActiveAction>(null);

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

  function errorFor(field: keyof FormValues): string {
    return errors[field] ?? fieldErrors[field] ?? "";
  }

  function validate(forPublish: boolean): boolean {
    const problems: Record<string, string> = {};

    const title = values.title.trim();
    const description = values.description.trim();
    const category = values.category.trim();
    const locationOrLink = values.locationOrLink.trim();
    const offerDetails = values.offerDetails.trim();
    const promoCode = values.promoCode.trim();
    const registrationLink = values.registrationLink.trim();

    if (!title) {
      problems.title = "Enter a title for your announcement.";
    } else if (title.length > 200) {
      problems.title = "Keep the title under 200 characters.";
    }

    if (!description) {
      problems.description = "Describe your announcement.";
    } else if (description.length > 10_000) {
      problems.description = "Keep the description under 10,000 characters.";
    }

    if (!category) {
      problems.category = "Choose a category.";
    } else if (category.length > 80) {
      problems.category = "Keep the category under 80 characters.";
    }

    if (locationOrLink.length > 2000) {
      problems.locationOrLink = "Keep the location or link under 2,000 characters.";
    } else if (locationOrLink && looksLikeUrl(locationOrLink)) {
      if (!isValidHttpUrl(locationOrLink)) {
        problems.locationOrLink =
          "Enter a valid http(s) URL, or use a plain location name.";
      }
    }

    if (offerDetails.length > 10_000) {
      problems.offerDetails = "Keep offer details under 10,000 characters.";
    }

    if (promoCode.length > 100) {
      problems.promoCode = "Keep the promo code under 100 characters.";
    }

    if (registrationLink.length > 2000) {
      problems.registrationLink = "Keep the registration link under 2,000 characters.";
    } else if (registrationLink && !isValidHttpUrl(registrationLink)) {
      problems.registrationLink =
        "Enter a valid http(s) link, e.g. https://example.com/register.";
    }

    const publishStartAt = localDateTimeToIso(values.publishStartAt);
    const publishEndAt = localDateTimeToIso(values.publishEndAt);

    if (!values.publishStartAt) {
      problems.publishStartAt = "Choose a start date and time.";
    } else if (!publishStartAt) {
      problems.publishStartAt = "Enter a valid start date and time.";
    }

    if (!values.publishEndAt) {
      problems.publishEndAt = "Choose an end date and time.";
    } else if (!publishEndAt) {
      problems.publishEndAt = "Enter a valid end date and time.";
    }

    if (publishStartAt && publishEndAt) {
      if (new Date(publishEndAt).getTime() <= new Date(publishStartAt).getTime()) {
        problems.publishEndAt = "The end date must be after the start date.";
      } else if (
        forPublish &&
        new Date(publishEndAt).getTime() <= Date.now()
      ) {
        problems.publishEndAt =
          "The end date must be in the future before you can publish.";
      }
    }

    setErrors(problems);

    return Object.keys(problems).length === 0;
  }

  function buildPayload(): AnnouncementPayload | null {
    const publishStartAt = localDateTimeToIso(values.publishStartAt);
    const publishEndAt = localDateTimeToIso(values.publishEndAt);

    if (!publishStartAt || !publishEndAt) return null;

    return {
      title: values.title.trim(),
      description: values.description.trim(),
      category: values.category.trim(),
      locationOrLink: values.locationOrLink.trim() || null,
      registrationLink: values.registrationLink.trim() || null,
      offerDetails: values.offerDetails.trim() || null,
      promoCode: values.promoCode.trim() || null,
      publishStartAt,
      publishEndAt,
    };
  }

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!validate(false)) return;

    const payload = buildPayload();
    if (!payload) return;

    setActiveAction("save");
    await onSave(payload);
    setActiveAction(null);
  }

  async function handlePublish() {
    if (!validate(true)) return;

    const payload = buildPayload();
    if (!payload) return;

    setActiveAction("publish");
    await onPublish(payload);
    setActiveAction(null);
  }

  const saveLabel =
    mode === "create" || canPublish ? "Save as draft" : "Save changes";

  return (
    <form className="announcement-form" onSubmit={handleSave} noValidate>
      <header className="announcement-form__head">
        <div>
          <span className="announcement-form__eyebrow">
            {mode === "create" ? "New announcement" : "Edit announcement"}
          </span>

          <h1>
            {mode === "create" ? (
              <>
                Create an <em>announcement</em>
              </>
            ) : (
              <>
                Edit <em>announcement</em>
              </>
            )}
          </h1>

          <p>
            Share an offer, event, or update with students. Drafts stay private
            until you publish them.
          </p>
        </div>
      </header>

      <section
        className="announcement-form__row"
        aria-labelledby="announcement-details-heading"
      >
        <div className="announcement-form__row-label">
          <h2 id="announcement-details-heading">Details</h2>
          <p>The information students will see when they browse your post.</p>
        </div>

        <div className="announcement-form__grid">
          <div className="announcement-form__field announcement-form__field--full">
            <label htmlFor="announcement-title">Title</label>

            <input
              id="announcement-title"
              value={values.title}
              onChange={(e) => handleChange("title", e.target.value)}
              aria-invalid={Boolean(errorFor("title"))}
              placeholder="e.g. Summer design workshop"
            />

            {errorFor("title") && (
              <span className="announcement-form__error">
                {errorFor("title")}
              </span>
            )}
          </div>

          <div className="announcement-form__field">
            <label htmlFor="announcement-category">Category</label>

            <input
              id="announcement-category"
              value={values.category}
              onChange={(e) => handleChange("category", e.target.value)}
              aria-invalid={Boolean(errorFor("category"))}
              placeholder="e.g. Workshop, offer, event"
            />

            {errorFor("category") && (
              <span className="announcement-form__error">
                {errorFor("category")}
              </span>
            )}
          </div>

          <div className="announcement-form__field">
            <label htmlFor="announcement-promo-code">Promo code</label>

            <input
              id="announcement-promo-code"
              value={values.promoCode}
              onChange={(e) => handleChange("promoCode", e.target.value)}
              aria-invalid={Boolean(errorFor("promoCode"))}
              placeholder="Optional"
            />

            {errorFor("promoCode") && (
              <span className="announcement-form__error">
                {errorFor("promoCode")}
              </span>
            )}
          </div>

          <div className="announcement-form__field announcement-form__field--full">
            <label htmlFor="announcement-description">Description</label>

            <textarea
              id="announcement-description"
              rows={6}
              value={values.description}
              onChange={(e) => handleChange("description", e.target.value)}
              aria-invalid={Boolean(errorFor("description"))}
              placeholder="Tell students what this announcement is about."
            />

            {errorFor("description") && (
              <span className="announcement-form__error">
                {errorFor("description")}
              </span>
            )}
          </div>

          <div className="announcement-form__field">
            <label htmlFor="announcement-location">Location or link</label>

            <input
              id="announcement-location"
              value={values.locationOrLink}
              onChange={(e) => handleChange("locationOrLink", e.target.value)}
              aria-invalid={Boolean(errorFor("locationOrLink"))}
              placeholder="Place name or https://..."
            />

            {errorFor("locationOrLink") && (
              <span className="announcement-form__error">
                {errorFor("locationOrLink")}
              </span>
            )}
          </div>

          <div className="announcement-form__field">
            <label htmlFor="announcement-registration-link">
              Registration link
            </label>

            <input
              id="announcement-registration-link"
              type="url"
              value={values.registrationLink}
              onChange={(e) =>
                handleChange("registrationLink", e.target.value)
              }
              aria-invalid={Boolean(errorFor("registrationLink"))}
              placeholder="https://..."
            />

            {errorFor("registrationLink") && (
              <span className="announcement-form__error">
                {errorFor("registrationLink")}
              </span>
            )}
          </div>

          <div className="announcement-form__field announcement-form__field--full">
            <label htmlFor="announcement-offer-details">Offer details</label>

            <textarea
              id="announcement-offer-details"
              rows={4}
              value={values.offerDetails}
              onChange={(e) => handleChange("offerDetails", e.target.value)}
              aria-invalid={Boolean(errorFor("offerDetails"))}
              placeholder="What is included, eligibility, pricing, or other details."
            />

            {errorFor("offerDetails") && (
              <span className="announcement-form__error">
                {errorFor("offerDetails")}
              </span>
            )}
          </div>
        </div>
      </section>

      <section
        className="announcement-form__row announcement-form__row--last"
        aria-labelledby="announcement-schedule-heading"
      >
        <div className="announcement-form__row-label">
          <h2 id="announcement-schedule-heading">Schedule</h2>
          <p>When the announcement becomes visible and when it expires.</p>
        </div>

        <div className="announcement-form__grid">
          <div className="announcement-form__field">
            <label htmlFor="announcement-start">Start date &amp; time</label>

            <input
              id="announcement-start"
              type="datetime-local"
              value={values.publishStartAt}
              onChange={(e) => handleChange("publishStartAt", e.target.value)}
              aria-invalid={Boolean(errorFor("publishStartAt"))}
            />

            {errorFor("publishStartAt") && (
              <span className="announcement-form__error">
                {errorFor("publishStartAt")}
              </span>
            )}
          </div>

          <div className="announcement-form__field">
            <label htmlFor="announcement-end">End date &amp; time</label>

            <input
              id="announcement-end"
              type="datetime-local"
              value={values.publishEndAt}
              onChange={(e) => handleChange("publishEndAt", e.target.value)}
              aria-invalid={Boolean(errorFor("publishEndAt"))}
            />

            {errorFor("publishEndAt") && (
              <span className="announcement-form__error">
                {errorFor("publishEndAt")}
              </span>
            )}
          </div>
        </div>
      </section>

      <div className="announcement-form__actions">
        <button
          type="button"
          className="announcement-form__cancel"
          disabled={isSaving}
          onClick={onCancel}
        >
          Cancel
        </button>

        <button
          type="submit"
          className={
            canPublish
              ? "announcement-form__draft"
              : "announcement-form__save"
          }
          disabled={isSaving}
        >
          {isSaving && activeAction === "save" ? "Saving..." : saveLabel}
        </button>

        {canPublish && (
          <button
            type="button"
            className="announcement-form__publish"
            disabled={isSaving}
            onClick={() => void handlePublish()}
          >
            {isSaving && activeAction === "publish"
              ? "Publishing..."
              : "Publish"}
          </button>
        )}
      </div>
    </form>
  );
}

export default AnnouncementForm;
