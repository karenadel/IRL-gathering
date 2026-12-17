import {
  Bookmark,
  CalendarClock,
  Clock,
  ExternalLink,
  MapPin,
  Megaphone,
  Sparkles,
  Ticket,
} from "lucide-react";

import {
  formatAnnouncementDate,
  localDateTimeToIso,
} from "../utils/announcementDates";
import { announcementCoverTone } from "./announcementCover";

interface AnnouncementPreviewProps {
  title: string;
  description: string;
  category: string;
  locationOrLink: string;
  offerDetails: string;
  promoCode: string;
  publishStartAt: string;
  publishEndAt: string;
  coverPreview?: string | null;
}

function previewDate(value: string): string {
  const iso = localDateTimeToIso(value);
  return iso ? formatAnnouncementDate(iso) : "Not set yet";
}

function AnnouncementPreview({
  title,
  description,
  category,
  locationOrLink,
  offerDetails,
  promoCode,
  publishStartAt,
  publishEndAt,
  coverPreview,
}: AnnouncementPreviewProps) {
  const tone = announcementCoverTone(category || "campus");

  return (
    <aside className="org-preview" aria-label="Student preview">
      <div className="org-preview__head">
        <span className="org-eyebrow">LIVE PREVIEW</span>
        <span className="org-preview__hint">What students will see</span>
      </div>

      <article className="org-preview__card">
        <div className={`org-preview__cover org-ann-cover--${tone}`}>
          {coverPreview ? (
            <img src={coverPreview} alt="" className="org-ann-cover__image" />
          ) : (
            <>
              <span className="org-ann-cover__orb org-ann-cover__orb--one" aria-hidden="true" />
              <span className="org-ann-cover__orb org-ann-cover__orb--two" aria-hidden="true" />
              <span className="org-ann-cover__icon" aria-hidden="true">
                {tone === "amber" || tone === "rose" ? (
                  <Sparkles size={30} strokeWidth={1.7} />
                ) : (
                  <Megaphone size={30} strokeWidth={1.7} />
                )}
              </span>
            </>
          )}
          <span className="org-preview__category">
            {category.trim() || "Category"}
          </span>
        </div>

        <div className="org-preview__body">
          <div className="org-preview__org">
            <span className="org-preview__org-mark" aria-hidden="true">
              IR
            </span>
            <div>
              <strong>Your organization</strong>
              <span>campus announcement</span>
            </div>
            <Bookmark size={16} aria-hidden="true" />
          </div>

          <h3>{title.trim() || "Your announcement title"}</h3>
          <p className={description.trim() ? "" : "is-placeholder"}>
            {description.trim() ||
              "Add a short description so students know what this announcement is about."}
          </p>

          {promoCode.trim() && (
            <div className="org-preview__coupon">
              <Ticket size={17} aria-hidden="true" />
              <div>
                <span>Student promo code</span>
                <strong>{promoCode.trim()}</strong>
              </div>
            </div>
          )}

          {offerDetails.trim() && (
            <div className="org-preview__detail">
              <span>The offer</span>
              <p>{offerDetails.trim()}</p>
            </div>
          )}

          <div className="org-preview__meta">
            <span>
              <CalendarClock size={13} aria-hidden="true" />
              {previewDate(publishStartAt)}
            </span>
            <span>
              <Clock size={13} aria-hidden="true" />
              {previewDate(publishEndAt)}
            </span>
          </div>

          {locationOrLink.trim() && (
            <div className="org-preview__location">
              {/^https?:\/\//i.test(locationOrLink.trim()) ? (
                <ExternalLink size={13} aria-hidden="true" />
              ) : (
                <MapPin size={13} aria-hidden="true" />
              )}
              <span>{locationOrLink.trim()}</span>
            </div>
          )}
        </div>
      </article>

      <p className="org-preview__footnote">
        Preview only — students see the published version once you publish.
      </p>
    </aside>
  );
}

export default AnnouncementPreview;
