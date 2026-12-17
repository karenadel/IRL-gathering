import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from "react";
import {
  CalendarDays,
  CheckCircle2,
  Circle,
  FileText,
  ImagePlus,
  Info,
  Loader2,
  LockKeyhole,
  Megaphone,
  Save,
  Send,
  Tag,
  Trash2,
  Upload,
} from "lucide-react";

import { uploadAnnouncementImage } from "../api/announcements.api";
import type {
  Announcement,
  AnnouncementPayload,
} from "../types/announcement.types";

import {
  isoToLocalDateTime,
  localDateTimeToIso,
} from "../utils/announcementDates";

import AnnouncementPreview from "./AnnouncementPreview";
import PageHeader from "./ui/PageHeader";
import SectionCard from "./ui/SectionCard";
import StatusBadge from "./ui/StatusBadge";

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

const COVER_TYPES = ["image/png", "image/jpeg", "image/webp"];
const COVER_MAX_BYTES = 5 * 1024 * 1024;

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

function CharacterCount({
  value,
  max,
}: {
  value: string;
  max: number;
}) {
  return (
    <span
      className={`announcement-form__counter ${
        value.length > max ? "is-over" : ""
      }`}
    >
      {value.length.toLocaleString()} / {max.toLocaleString()}
    </span>
  );
}

function ChecklistItem({ ready, label }: { ready: boolean; label: string }) {
  return (
    <li className={ready ? "is-ready" : ""}>
      {ready ? (
        <CheckCircle2 size={15} aria-hidden="true" />
      ) : (
        <Circle size={15} aria-hidden="true" />
      )}
      <span>{label}</span>
    </li>
  );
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
  const [baseline] = useState<FormValues>(() =>
    valuesFromAnnouncement(initialAnnouncement)
  );

  const initialImageUrl = initialAnnouncement?.imageUrl ?? null;

  // `null` means "removed", a string is the uploaded URL, and `undefined`
  // means "unchanged" (edit requests then omit imageUrl).
  const [uploadedImageUrl, setUploadedImageUrl] = useState<
    string | null | undefined
  >(undefined);
  const [coverPreview, setCoverPreview] = useState<string | null>(
    initialImageUrl
  );
  const [coverError, setCoverError] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const coverUrlRef = useRef<string | null>(null);
  const uploadRequestRef = useRef(0);

  useEffect(() => {
    return () => {
      if (coverUrlRef.current) URL.revokeObjectURL(coverUrlRef.current);
    };
  }, []);

  function replaceCoverPreview(next: string | null) {
    if (coverUrlRef.current) URL.revokeObjectURL(coverUrlRef.current);
    coverUrlRef.current = next;
    setCoverPreview(next);
  }

  async function pickCover(file: File | undefined) {
    if (!file) return;

    if (!COVER_TYPES.includes(file.type)) {
      setCoverError("Use a PNG, JPG or WebP image.");
      return;
    }

    if (file.size > COVER_MAX_BYTES) {
      setCoverError("Keep the cover image under 5 MB.");
      return;
    }

    const previousPreview =
      uploadedImageUrl === undefined ? initialImageUrl : uploadedImageUrl;
    const requestId = uploadRequestRef.current + 1;
    uploadRequestRef.current = requestId;

    setCoverError(null);
    setIsUploadingImage(true);
    replaceCoverPreview(URL.createObjectURL(file));

    try {
      const imageUrl = await uploadAnnouncementImage(file);
      if (uploadRequestRef.current !== requestId) return;
      setUploadedImageUrl(imageUrl);
    } catch (err) {
      if (uploadRequestRef.current !== requestId) return;
      replaceCoverPreview(previousPreview);
      setCoverError(
        err instanceof Error
          ? err.message
          : "Image upload failed. Please try again."
      );
    } finally {
      if (uploadRequestRef.current === requestId) {
        setIsUploadingImage(false);
      }
    }
  }

  function removeCover() {
    uploadRequestRef.current += 1;
    setIsUploadingImage(false);
    setCoverError(null);
    setUploadedImageUrl(null);
    replaceCoverPreview(null);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    pickCover(event.dataTransfer.files?.[0]);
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

    const payload: AnnouncementPayload = {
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

    if (mode === "create") {
      payload.imageUrl = uploadedImageUrl === undefined ? null : uploadedImageUrl;
    } else if (uploadedImageUrl !== undefined) {
      payload.imageUrl = uploadedImageUrl;
    }

    return payload;
  }

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (isUploadingImage) {
      setCoverError("Wait for the cover image upload to finish before saving.");
      return;
    }

    if (!validate(false)) return;

    const payload = buildPayload();
    if (!payload) return;

    setActiveAction("save");
    await onSave(payload);
    setActiveAction(null);
  }

  async function handlePublish() {
    if (isUploadingImage) {
      setCoverError("Wait for the cover image upload to finish before publishing.");
      return;
    }

    if (!validate(true)) return;

    const payload = buildPayload();
    if (!payload) return;

    setActiveAction("publish");
    await onPublish(payload);
    setActiveAction(null);
  }

  const busy = isSaving || isUploadingImage;
  const saveLabel =
    mode === "create" || canPublish ? "Save draft" : "Save changes";
  const isDirty =
    JSON.stringify(values) !== JSON.stringify(baseline) ||
    uploadedImageUrl !== undefined;

  const checklist = {
    details:
      Boolean(values.title.trim()) &&
      Boolean(values.description.trim()) &&
      Boolean(values.category.trim()),
    schedule:
      Boolean(localDateTimeToIso(values.publishStartAt)) &&
      Boolean(localDateTimeToIso(values.publishEndAt)),
    links: true,
  };

  return (
    <form className="announcement-form" onSubmit={handleSave} noValidate>
      <PageHeader
        eyebrow={mode === "create" ? "New announcement" : "Edit announcement"}
        title={
          mode === "create" ? (
            <>
              Create an <em>announcement</em>
            </>
          ) : (
            <>
              Edit <em>announcement</em>
            </>
          )
        }
        description="Share an offer, event or update with students. Drafts stay private until you publish them."
      />

      <div className="announcement-form__layout">
        <div className="announcement-form__main">
          <SectionCard
            title="Details"
            description="The information students see first when browsing."
            icon={FileText}
            className="announcement-form__section"
          >
            <div className="announcement-form__grid">
              <div className="announcement-form__field announcement-form__field--full">
                <div className="announcement-form__label-row">
                  <label htmlFor="announcement-title">Title</label>
                  <CharacterCount value={values.title} max={200} />
                </div>

                <input
                  id="announcement-title"
                  value={values.title}
                  onChange={(e) => handleChange("title", e.target.value)}
                  aria-invalid={Boolean(errorFor("title"))}
                  aria-describedby={
                    errorFor("title") ? "announcement-title-error" : undefined
                  }
                  placeholder="e.g. Summer design workshop"
                />

                {errorFor("title") ? (
                  <span
                    id="announcement-title-error"
                    className="announcement-form__error"
                    role="alert"
                  >
                    {errorFor("title")}
                  </span>
                ) : (
                  <span className="announcement-form__helper">
                    A clear, specific title works best — around 60 characters.
                  </span>
                )}
              </div>

              <div className="announcement-form__field">
                <div className="announcement-form__label-row">
                  <label htmlFor="announcement-category">Category</label>
                  <CharacterCount value={values.category} max={80} />
                </div>

                <input
                  id="announcement-category"
                  value={values.category}
                  onChange={(e) => handleChange("category", e.target.value)}
                  aria-invalid={Boolean(errorFor("category"))}
                  placeholder="e.g. Workshop, offer, event"
                />

                {errorFor("category") && (
                  <span className="announcement-form__error" role="alert">
                    {errorFor("category")}
                  </span>
                )}
              </div>

              <div className="announcement-form__field announcement-form__field--full">
                <div className="announcement-form__label-row">
                  <label htmlFor="announcement-description">Description</label>
                  <CharacterCount value={values.description} max={10000} />
                </div>

                <textarea
                  id="announcement-description"
                  rows={6}
                  value={values.description}
                  onChange={(e) => handleChange("description", e.target.value)}
                  aria-invalid={Boolean(errorFor("description"))}
                  placeholder="Tell students what this announcement is about."
                />

                {errorFor("description") ? (
                  <span className="announcement-form__error" role="alert">
                    {errorFor("description")}
                  </span>
                ) : (
                  <span className="announcement-form__helper">
                    Explain the who, what and why in a few friendly sentences.
                  </span>
                )}
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="Media"
            description="Add a cover image to make your announcement stand out."
            icon={ImagePlus}
            className="announcement-form__section"
          >
            <div
              className={`announcement-form__dropzone ${
                isDragging ? "is-dragging" : ""
              } ${coverPreview ? "has-preview" : ""}`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              {coverPreview ? (
                <div className="announcement-form__cover-preview">
                  <img src={coverPreview} alt="Selected cover preview" />
                  <div className="announcement-form__cover-actions">
                    <button
                      type="button"
                      className="org-btn org-btn--secondary org-btn--sm"
                      onClick={() => coverInputRef.current?.click()}
                      disabled={busy}
                    >
                      <Upload size={14} aria-hidden="true" />
                      Replace
                    </button>
                    <button
                      type="button"
                      className="org-btn org-btn--ghost org-btn--sm"
                      onClick={removeCover}
                      disabled={busy}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="announcement-form__dropzone-trigger"
                  onClick={() => coverInputRef.current?.click()}
                  disabled={busy}
                >
                  <span className="announcement-form__dropzone-icon" aria-hidden="true">
                    <ImagePlus size={24} strokeWidth={1.8} />
                  </span>
                  <strong>Drop a cover image here or click to browse</strong>
                  <span>PNG, JPG or WebP, up to 5 MB.</span>
                </button>
              )}

              <input
                ref={coverInputRef}
                type="file"
                accept={COVER_TYPES.join(",")}
                hidden
                onChange={(event) => {
                  pickCover(event.target.files?.[0]);
                  event.target.value = "";
                }}
                aria-label="Announcement cover image"
              />
            </div>

            {coverError && (
              <span className="announcement-form__error" role="alert">
                {coverError}
              </span>
            )}

            {isUploadingImage && (
              <span
                className="announcement-form__uploading"
                role="status"
                aria-live="polite"
              >
                <Loader2 size={14} className="org-spin" aria-hidden="true" />
                Uploading cover image…
              </span>
            )}

            <p className="announcement-form__media-note">
              <Info size={14} aria-hidden="true" />
              JPEG, PNG or WebP up to 5 MB. Uploading a cover requires an
              organization profile. The uploaded image is saved when you save
              or publish this announcement.
            </p>
          </SectionCard>

          <SectionCard
            title="Schedule"
            description="When the announcement becomes visible and when it ends."
            icon={CalendarDays}
            className="announcement-form__section"
          >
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
                {errorFor("publishStartAt") ? (
                  <span className="announcement-form__error" role="alert">
                    {errorFor("publishStartAt")}
                  </span>
                ) : (
                  <span className="announcement-form__helper">
                    Students can see the announcement from this moment.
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
                {errorFor("publishEndAt") ? (
                  <span className="announcement-form__error" role="alert">
                    {errorFor("publishEndAt")}
                  </span>
                ) : (
                  <span className="announcement-form__helper">
                    Publishing requires the end date to be in the future.
                  </span>
                )}
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="Promo & Links"
            description="Optional perks, promo codes and where students should go next."
            icon={Tag}
            className="announcement-form__section"
          >
            <div className="announcement-form__grid">
              <div className="announcement-form__field">
                <div className="announcement-form__label-row">
                  <label htmlFor="announcement-promo-code">Promo code</label>
                  <CharacterCount value={values.promoCode} max={100} />
                </div>
                <input
                  id="announcement-promo-code"
                  value={values.promoCode}
                  onChange={(e) => handleChange("promoCode", e.target.value)}
                  aria-invalid={Boolean(errorFor("promoCode"))}
                  placeholder="Optional — e.g. IRL20"
                />
                {errorFor("promoCode") && (
                  <span className="announcement-form__error" role="alert">
                    {errorFor("promoCode")}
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
                {errorFor("locationOrLink") ? (
                  <span className="announcement-form__error" role="alert">
                    {errorFor("locationOrLink")}
                  </span>
                ) : (
                  <span className="announcement-form__helper">
                    A room, campus spot or a link students can open.
                  </span>
                )}
              </div>

              <div className="announcement-form__field announcement-form__field--full">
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
                {errorFor("registrationLink") ? (
                  <span className="announcement-form__error" role="alert">
                    {errorFor("registrationLink")}
                  </span>
                ) : (
                  <span className="announcement-form__helper">
                    Must be a full http(s) link, e.g. https://forms.gle/...
                  </span>
                )}
              </div>

              <div className="announcement-form__field announcement-form__field--full">
                <div className="announcement-form__label-row">
                  <label htmlFor="announcement-offer-details">Offer details</label>
                  <CharacterCount value={values.offerDetails} max={10000} />
                </div>
                <textarea
                  id="announcement-offer-details"
                  rows={4}
                  value={values.offerDetails}
                  onChange={(e) => handleChange("offerDetails", e.target.value)}
                  aria-invalid={Boolean(errorFor("offerDetails"))}
                  placeholder="What is included, eligibility, pricing, or other details."
                />
                {errorFor("offerDetails") ? (
                  <span className="announcement-form__error" role="alert">
                    {errorFor("offerDetails")}
                  </span>
                ) : (
                  <span className="announcement-form__helper">
                    Optional. Spell out exactly what students get.
                  </span>
                )}
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="Visibility"
            description="How this announcement appears to students."
            icon={LockKeyhole}
            className="announcement-form__section"
          >
            <div className="announcement-form__visibility">
              <div className="announcement-form__visibility-status">
                <span className="announcement-form__visibility-label">
                  Current status
                </span>
                {initialAnnouncement ? (
                  <StatusBadge state={initialAnnouncement.lifecycleState} />
                ) : (
                  <StatusBadge state="draft" />
                )}
                <p>
                  {initialAnnouncement?.lifecycleState === "published"
                    ? "Changes go live as soon as you save them."
                    : "Drafts stay private. Publish when you are ready for students to see it."}
                </p>
              </div>

              <ul className="announcement-form__checklist" aria-label="Publish readiness">
                <ChecklistItem
                  ready={checklist.details}
                  label="Title, category and description are filled in"
                />
                <ChecklistItem
                  ready={checklist.schedule}
                  label="Start and end dates are set"
                />
                <ChecklistItem
                  ready={checklist.links}
                  label="Links are optional and checked before saving"
                />
              </ul>
            </div>
          </SectionCard>
        </div>

        <div className="announcement-form__aside">
          <AnnouncementPreview
            title={values.title}
            description={values.description}
            category={values.category}
            locationOrLink={values.locationOrLink}
            offerDetails={values.offerDetails}
            promoCode={values.promoCode}
            publishStartAt={values.publishStartAt}
            publishEndAt={values.publishEndAt}
            coverPreview={coverPreview}
          />

          <div className="announcement-form__tip">
            <Megaphone size={17} aria-hidden="true" />
            <div>
              <strong>Make it easy to act on</strong>
              <span>
                A clear title, one strong call to action and a specific date
                range help students decide faster.
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="announcement-form__actions">
        <div className="announcement-form__actions-status" aria-live="polite">
          {isDirty ? (
            <>
              <span className="announcement-form__dirty-dot" aria-hidden="true" />
              Unsaved changes
            </>
          ) : (
            <>
              <CheckCircle2 size={14} aria-hidden="true" />
              No unsaved changes
            </>
          )}
        </div>

        <div className="announcement-form__actions-buttons">
          <button
            type="button"
            className="org-btn org-btn--ghost"
            disabled={busy}
            onClick={onCancel}
          >
            Cancel
          </button>

          <button
            type="submit"
            className={`org-btn ${
              canPublish ? "org-btn--secondary" : "org-btn--primary"
            }`}
            disabled={busy}
          >
            {isSaving && activeAction === "save" ? (
              <Loader2 size={15} className="org-spin" aria-hidden="true" />
            ) : (
              <Save size={15} aria-hidden="true" />
            )}
            {isSaving && activeAction === "save" ? "Saving..." : saveLabel}
          </button>

          {canPublish && (
            <button
              type="button"
              className="org-btn org-btn--primary"
              disabled={busy}
              onClick={() => void handlePublish()}
            >
              {isSaving && activeAction === "publish" ? (
                <Loader2 size={15} className="org-spin" aria-hidden="true" />
              ) : (
                <Send size={15} aria-hidden="true" />
              )}
              {isSaving && activeAction === "publish" ? "Publishing..." : "Publish"}
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

export default AnnouncementForm;
