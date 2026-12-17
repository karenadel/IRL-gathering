import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  AtSign,
  Building2,
  CalendarClock,
  ImagePlus,
  Mail,
  MapPin,
  Megaphone,
  Pencil,
  Phone,
  Share2,
  Sparkles,
  Trophy,
  Upload,
  UsersRound,
} from "lucide-react";

import type { OrganizationType } from "../../onboarding/types/onboarding.types";

import type {
  Organization,
  UpdateOrganizationPayload,
} from "../types/organization.types";
import type { Announcement } from "../types/announcement.types";

import { ORGANIZATION_TYPES } from "../../onboarding/config/organizationTypes";

import OrganizerAnnouncementCard from "./OrganizerAnnouncementCard";
import SectionCard from "./ui/SectionCard";
import StatCard from "./ui/StatCard";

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
  announcements?: Announcement[];
  announcementsLoading?: boolean;
}

interface FormValues {
  organizationName: string;
  organizationType: OrganizationType | "";
  description: string;
  contactPhone: string;
  contactEmail: string;
}

type ProfileAnnouncementTab = "active" | "upcoming" | "drafts" | "past";

const PROFILE_TABS: Array<{ key: ProfileAnnouncementTab; label: string }> = [
  { key: "active", label: "Active" },
  { key: "upcoming", label: "Upcoming" },
  { key: "drafts", label: "Drafts" },
  { key: "past", label: "Past" },
];

function classifyAnnouncement(
  announcement: Announcement,
  now: number
): ProfileAnnouncementTab {
  if (announcement.lifecycleState === "draft") return "drafts";
  if (announcement.lifecycleState === "closed") return "past";
  if (announcement.lifecycleState === "withdrawn") return "past";

  const start = new Date(announcement.publishStartAt).getTime();
  const end = new Date(announcement.publishEndAt).getTime();

  if (!Number.isNaN(end) && end <= now) return "past";
  if (!Number.isNaN(start) && start > now) return "upcoming";
  return "active";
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
  announcements = [],
  announcementsLoading = false,
}: OrganizationFormProps) {
  const [values, setValues] = useState<FormValues>(() =>
    valuesFrom(organization)
  );

  const [errors, setErrors] = useState<Record<string, string>>({});

  const [isEditing, setIsEditing] = useState(false);
  const [profileTab, setProfileTab] =
    useState<ProfileAnnouncementTab>("active");
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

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

  useEffect(() => {
    if (!shareFeedback) return;
    const timer = window.setTimeout(() => setShareFeedback(null), 2400);
    return () => window.clearTimeout(timer);
  }, [shareFeedback]);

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

  async function handleShare() {
    const url = window.location.href;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({
          title: organization.organizationName,
          text: `Check out ${organization.organizationName} on IRL.`,
          url,
        });
        setShareFeedback("Shared");
      } else {
        await navigator.clipboard.writeText(url);
        setShareFeedback("Link copied");
      }
    } catch {
      // User cancelled the native share sheet or clipboard was unavailable.
    }
  }

  const displayedLogo = logoPreview ?? organization.logoUrl;
  const logoBusy = isUpdatingLogo || isSaving;
  const selectedLogoError = logoPickError ?? logoError;

  const typeLabel =
    ORGANIZATION_TYPES.find(
      (type) => type.value === values.organizationType
    )?.label ?? organization.organizationType;

  const [now] = useState(() => Date.now());

  const profileAnnouncements = useMemo(() => {
    const grouped: Record<ProfileAnnouncementTab, Announcement[]> = {
      active: [],
      upcoming: [],
      drafts: [],
      past: [],
    };

    for (const announcement of announcements) {
      grouped[classifyAnnouncement(announcement, now)].push(announcement);
    }

    return grouped;
  }, [announcements, now]);

  const totalAnnouncements = announcements.length;
  const saveCountsAvailable = announcements.every(
    (announcement) => typeof announcement.saveCount === "number"
  );
  const totalSaves =
    announcements.length === 0
      ? 0
      : saveCountsAvailable
        ? announcements.reduce(
            (sum, announcement) => sum + (announcement.saveCount ?? 0),
            0
          )
        : null;

  const visibleProfileAnnouncements = profileAnnouncements[profileTab];

  function handleProfileTabKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const nextIndex =
      (index + direction + PROFILE_TABS.length) % PROFILE_TABS.length;
    const next = PROFILE_TABS[nextIndex];
    setProfileTab(next.key);
    document.getElementById(`profile-tab-${next.key}`)?.focus();
  }

  const heroDescription =
    values.description.trim() ||
    "Add a short tagline so students know what your organization is about.";

  return (
    <form className="organization-form" onSubmit={handleSubmit} noValidate>
      {/* ---------- hero banner ---------- */}
      <header className="org-profile-hero">
        <span className="org-profile-hero__pattern" aria-hidden="true" />
        <span className="org-profile-hero__glow" aria-hidden="true" />

        <div className="org-profile-hero__inner">
          <div className="org-profile-hero__logo-wrap">
            <div className="org-profile-hero__logo" aria-hidden="true">
              {displayedLogo ? (
                <img src={displayedLogo} alt="" />
              ) : (
                <span>
                  {values.organizationName.trim()[0]?.toUpperCase() ?? "?"}
                </span>
              )}
            </div>
          </div>

          <div className="org-profile-hero__content">
            <span className="org-profile-hero__eyebrow">
              Organization Profile
            </span>
            <h1>
              {values.organizationName.trim() ||
                organization.organizationName}
            </h1>
            <p>{heroDescription}</p>

            <div className="org-profile-hero__meta">
              <span className="org-profile-hero__pill">
                <Building2 size={13} aria-hidden="true" />
                {typeLabel}
              </span>
              <span
                className="org-profile-hero__pill"
                title="Student follower counts are not exposed by the current organiser API yet."
              >
                <UsersRound size={13} aria-hidden="true" />
                — students
              </span>
              {values.contactEmail.trim() && (
                <span className="org-profile-hero__pill">
                  <Mail size={13} aria-hidden="true" />
                  {values.contactEmail.trim()}
                </span>
              )}
              {values.contactPhone.trim() && (
                <span className="org-profile-hero__pill">
                  <Phone size={13} aria-hidden="true" />
                  {values.contactPhone.trim()}
                </span>
              )}
            </div>
          </div>

          <div className="org-profile-hero__actions">
            {!isEditing && (
              <button
                type="button"
                className="org-btn org-profile-hero__edit"
                onClick={() => setIsEditing(true)}
              >
                <Pencil size={15} aria-hidden="true" />
                Edit Profile
              </button>
            )}
            {isEditing && (
              <span className="org-profile-hero__editing">
                <Pencil size={13} aria-hidden="true" />
                Editing profile
              </span>
            )}
            <button
              type="button"
              className="org-btn org-profile-hero__share"
              onClick={() => void handleShare()}
            >
              <Share2 size={15} aria-hidden="true" />
              {shareFeedback ?? "Share Page"}
            </button>
          </div>
        </div>
      </header>

      {/* ---------- stat cards ---------- */}
      <div
        className="org-profile-stats"
        aria-label="Organization statistics"
      >
        <StatCard
          tone="hero"
          label="Total announcements"
          value={totalAnnouncements}
          note="Every announcement shared by your organization."
          icon={Megaphone}
          sparkline={[
            profileAnnouncements.active.length,
            profileAnnouncements.upcoming.length,
            profileAnnouncements.drafts.length,
            Math.max(profileAnnouncements.past.length, 1),
          ]}
        />
        <StatCard
          label="Student Reach"
          value="—"
          note="Follower counts are not exposed by the organizer API yet."
          icon={UsersRound}
        />
        <StatCard
          label="Total Engagement"
          value={totalSaves ?? "—"}
          note={
            totalSaves === null
              ? "Save counts are not exposed by the organizer API yet."
              : "Total saves across your announcements."
          }
          icon={Sparkles}
          tone="success"
        />
        <StatCard
          label="Organizer Tier"
          value="—"
          note="Organizer tier will appear once activity data is available."
          icon={Trophy}
          tone="amber"
        />
      </div>

      {/* ---------- two-column body ---------- */}
      <div className="organization-form__layout">
        <div className="organization-form__main">
          {isEditing ? (
            <>
              <SectionCard
                title="Identity"
                description="Your logo and public brand details."
                icon={ImagePlus}
                className="organization-form__section"
              >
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
                        {organization.organizationName.trim()[0]?.toUpperCase() ??
                          "?"}
                      </span>
                    )}
                  </div>

                  <div className="organization-form__logo-copy">
                    <strong>Organization logo</strong>
                    <p>
                      {displayedLogo
                        ? "Your current organization logo."
                        : "No logo has been uploaded yet."}
                    </p>

                    <div className="organization-form__logo-actions">
                      <button
                        type="button"
                        className="org-btn org-btn--primary org-btn--sm"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={!isEditing || logoBusy}
                      >
                        <Upload size={14} aria-hidden="true" />
                        {isUpdatingLogo
                          ? "Uploading…"
                          : displayedLogo
                            ? "Change logo"
                            : "Upload logo"}
                      </button>

                      {displayedLogo && (
                        <button
                          type="button"
                          className="org-btn org-btn--ghost org-btn--sm organization-form__logo-remove"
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
              </SectionCard>

              <SectionCard
                title="About"
                description="Shown on your public listing and every announcement."
                icon={Building2}
                className="organization-form__section"
              >
                <div className="organization-form__grid">
                  <div className="organization-form__field">
                    <label htmlFor="organizationName">Organization name</label>

                    <input
                      id="organizationName"
                      value={values.organizationName}
                      disabled={!isEditing || isSaving}
                      onChange={(e) =>
                        handleChange("organizationName", e.target.value)
                      }
                      aria-invalid={Boolean(
                        errors.organizationName || fieldErrors.organizationName
                      )}
                    />

                    {(errors.organizationName ||
                      fieldErrors.organizationName) && (
                      <span className="organization-form__error" role="alert">
                        {errors.organizationName ||
                          fieldErrors.organizationName}
                      </span>
                    )}
                  </div>

                  <div className="organization-form__field">
                    <label htmlFor="organizationType">Organization type</label>

                    <select
                      id="organizationType"
                      value={values.organizationType}
                      disabled={!isEditing || isSaving}
                      onChange={(e) =>
                        handleChange("organizationType", e.target.value)
                      }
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

                    {(errors.organizationType ||
                      fieldErrors.organizationType) && (
                      <span className="organization-form__error" role="alert">
                        {errors.organizationType ||
                          fieldErrors.organizationType}
                      </span>
                    )}
                  </div>

                  <div className="organization-form__field organization-form__field--full">
                    <div className="organization-form__label-row">
                      <label htmlFor="description">Description</label>
                      <span className="organization-form__counter">
                        {values.description.length.toLocaleString()} / 10,000
                      </span>
                    </div>

                    <textarea
                      id="description"
                      rows={6}
                      value={values.description}
                      disabled={!isEditing || isSaving}
                      onChange={(e) =>
                        handleChange("description", e.target.value)
                      }
                      aria-invalid={Boolean(
                        errors.description || fieldErrors.description
                      )}
                    />

                    {(errors.description || fieldErrors.description) && (
                      <span className="organization-form__error" role="alert">
                        {errors.description || fieldErrors.description}
                      </span>
                    )}
                  </div>
                </div>
              </SectionCard>

              <SectionCard
                title="Contact"
                description="How students reach you about outings."
                icon={Phone}
                className="organization-form__section"
              >
                <div className="organization-form__grid">
                  <div className="organization-form__field">
                    <label htmlFor="contactPhone">Contact phone</label>

                    <input
                      id="contactPhone"
                      type="tel"
                      value={values.contactPhone}
                      disabled={!isEditing || isSaving}
                      placeholder="+201012345678"
                      onChange={(e) =>
                        handleChange("contactPhone", e.target.value)
                      }
                      aria-invalid={Boolean(
                        errors.contactPhone || fieldErrors.contactPhone
                      )}
                    />

                    {(errors.contactPhone || fieldErrors.contactPhone) && (
                      <span className="organization-form__error" role="alert">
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
                      onChange={(e) =>
                        handleChange("contactEmail", e.target.value)
                      }
                      aria-invalid={Boolean(
                        errors.contactEmail || fieldErrors.contactEmail
                      )}
                    />

                    {(errors.contactEmail || fieldErrors.contactEmail) && (
                      <span className="organization-form__error" role="alert">
                        {errors.contactEmail || fieldErrors.contactEmail}
                      </span>
                    )}
                  </div>
                </div>
              </SectionCard>
            </>
          ) : (
            <>
              <SectionCard
                title="About Organization"
                icon={Building2}
                className="organization-form__about-card"
              >
                <p className="organization-form__about-text">
                  {values.description.trim() ||
                    "No description has been added yet. Edit your profile to tell students what your organization does."}
                </p>

                <div className="organization-form__tag-row">
                  <span className="organization-form__tag">
                    <Building2 size={13} aria-hidden="true" />
                    {typeLabel}
                  </span>
                </div>

                <div className="organization-form__contact-chips">
                  {values.contactEmail.trim() && (
                    <a
                      href={`mailto:${values.contactEmail.trim()}`}
                      className="organization-form__contact-chip"
                    >
                      <AtSign size={14} aria-hidden="true" />
                      {values.contactEmail.trim()}
                    </a>
                  )}
                  {values.contactPhone.trim() && (
                    <a
                      href={`tel:${values.contactPhone.trim()}`}
                      className="organization-form__contact-chip"
                    >
                      <Phone size={14} aria-hidden="true" />
                      {values.contactPhone.trim()}
                    </a>
                  )}
                  {/* TODO(backend): add social links (Instagram, Facebook,
                      website) to the organization DTO; no fake links here. */}
                  {!values.contactEmail.trim() && !values.contactPhone.trim() && (
                    <span className="organization-form__contact-chip is-muted">
                      <MapPin size={14} aria-hidden="true" />
                      Contact details not added yet
                    </span>
                  )}
                </div>
              </SectionCard>

            </>
          )}
        </div>

        <aside className="organization-form__side">
          <SectionCard
            title="My Announcements"
            description="Latest announcements from your organization."
            icon={Megaphone}
            actions={
              <a
                href="/organizer/announcements"
                className="org-inline-link"
              >
                View all <span aria-hidden="true">→</span>
              </a>
            }
            className="organization-form__announcements-card"
          >
            <div
              className="organization-form__profile-tabs"
              role="tablist"
              aria-label="Filter organization announcements"
            >
              {PROFILE_TABS.map((tab, index) => {
                const active = profileTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    id={`profile-tab-${tab.key}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls="organization-profile-announcements"
                    tabIndex={active ? 0 : -1}
                    className={`organization-form__profile-tab ${
                      active ? "is-active" : ""
                    }`}
                    onClick={() => setProfileTab(tab.key)}
                    onKeyDown={(event) => handleProfileTabKeyDown(event, index)}
                  >
                    {tab.label}
                    <span>{profileAnnouncements[tab.key].length}</span>
                  </button>
                );
              })}
            </div>

            <div
              id="organization-profile-announcements"
              role="tabpanel"
              className="organization-form__announcement-grid"
            >
              {announcementsLoading ? (
                [0, 1].map((item) => (
                  <div
                    className="org-skeleton organization-form__announcement-skeleton"
                    key={item}
                  />
                ))
              ) : visibleProfileAnnouncements.length > 0 ? (
                visibleProfileAnnouncements.map((announcement) => (
                  <OrganizerAnnouncementCard
                    key={announcement.id}
                    announcement={announcement}
                    compact
                  />
                ))
              ) : (
                <div className="organization-form__profile-empty">
                  <span aria-hidden="true">
                    <CalendarClock size={20} />
                  </span>
                  <strong>Nothing here yet</strong>
                  <p>
                    {profileTab === "drafts"
                      ? "Saved drafts will appear here."
                      : `No ${profileTab} announcements right now.`}
                  </p>
                </div>
              )}
            </div>
          </SectionCard>

        </aside>
      </div>

      {isEditing && (
        <div className="organization-form__actions">
          <button
            type="button"
            className="org-btn org-btn--ghost"
            disabled={isSaving || isUpdatingLogo}
            onClick={handleCancel}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="org-btn org-btn--primary"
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
