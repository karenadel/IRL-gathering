import { useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  Clock,
  Copy,
  ExternalLink,
  Flag,
  MapPin,
  Ticket,
} from "lucide-react";

import { getInitials } from "../../../shared/utils/initials";
import { imageDeliveryUrl } from "../../../shared/utils/imageDelivery";
import type { StudentAnnouncement } from "../api/announcements.api";
import {
  announcementTheme,
  formatAnnouncementDate,
  formatAnnouncementDeadline,
  safeHttpUrl,
} from "../utils/announcementPresentation";
import "./announcement-card.css";

interface AnnouncementCardProps {
  announcement: StudentAnnouncement;
  id?: string;
  highlighted?: boolean;
  busy?: boolean;
  variant?: "card" | "post";
  onToggleSave: (announcement: StudentAnnouncement) => void;
  onReport?: (announcement: StudentAnnouncement) => void;
}

function AnnouncementCard({
  announcement,
  id,
  highlighted = false,
  busy = false,
  variant = "card",
  onToggleSave,
  onReport,
}: AnnouncementCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const isPost = variant === "post";
  const showDetails = isPost || expanded;
  const theme = announcementTheme(announcement.category || "campus");
  const coverUrl = safeHttpUrl(announcement.imageUrl);
  const locationUrl = safeHttpUrl(announcement.locationOrLink);
  const registrationUrl = safeHttpUrl(announcement.registrationLink);
  const hasDetails = Boolean(
    announcement.offerDetails ||
      announcement.locationOrLink ||
      announcement.registrationLink,
  );

  const handleCopy = async () => {
    if (!announcement.promoCode) return;
    try {
      await navigator.clipboard.writeText(announcement.promoCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <article
      id={id}
      tabIndex={highlighted ? -1 : undefined}
      className={`ann-card ${isPost ? "ann-card--post" : ""} ann-theme-${theme} ${
        showDetails ? "is-open" : ""
      } ${highlighted ? "ann-card--highlighted" : ""}`}
    >
      {coverUrl ? (
        <div className="ann-card__cover">
          <img src={imageDeliveryUrl(coverUrl, 1200)} alt="" loading="lazy" decoding="async" />
        </div>
      ) : null}

      <div className="ann-card__top">
        <span className="ann-card__org-mark" aria-hidden="true">
          {getInitials(announcement.organization.name, "IR")}
        </span>
        <div className="ann-card__org">
          <strong>{announcement.organization.name}</strong>
          <span>
            {isPost
              ? `Posted ${formatAnnouncementDate(announcement.publishStartAt)}`
              : "campus announcement"}
          </span>
        </div>
        <button
          type="button"
          className={`ann-save ${announcement.isSaved ? "is-saved" : ""}`}
          onClick={() => onToggleSave(announcement)}
          disabled={busy}
          aria-pressed={announcement.isSaved}
          aria-label={
            announcement.isSaved
              ? `Remove ${announcement.title} from saved announcements`
              : `Save ${announcement.title}`
          }
        >
          <Bookmark
            size={18}
            fill={announcement.isSaved ? "currentColor" : "none"}
          />
        </button>
      </div>

      <div className="ann-card__body">
        <div className="ann-card__chips">
          <span className="ann-chip ann-chip--category">
            {announcement.category}
          </span>
          <span className="ann-chip ann-chip--deadline">
            <Clock size={13} aria-hidden="true" />
            {formatAnnouncementDeadline(announcement.publishEndAt)}
          </span>
        </div>

        <h2 className="ann-card__title">{announcement.title}</h2>
        <p
          className={`ann-card__description ${
            showDetails ? "" : "ann-card__description--clamp"
          }`}
        >
          {announcement.description}
        </p>

        {announcement.promoCode ? (
          <div className="ann-coupon">
            <span className="ann-coupon__icon" aria-hidden="true">
              <Ticket size={19} />
            </span>
            <div className="ann-coupon__copy">
              <span>Student promo code</span>
              <strong>{announcement.promoCode}</strong>
            </div>
            <button
              type="button"
              className="ann-coupon__copy-button"
              onClick={() => void handleCopy()}
              aria-label={`Copy promo code ${announcement.promoCode}`}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        ) : null}
      </div>

      {showDetails && (isPost ? hasDetails || Boolean(announcement.publishEndAt) : true) ? (
        <div className="ann-card__details">
          {announcement.offerDetails ? (
            <div className="ann-detail ann-detail--offer">
              <span className="ann-detail__label">The offer</span>
              <p>{announcement.offerDetails}</p>
            </div>
          ) : null}

          <div className="ann-detail-grid">
            <div className="ann-detail">
              <span className="ann-detail__label">Runs until</span>
              <p>{formatAnnouncementDate(announcement.publishEndAt)}</p>
            </div>
            {announcement.locationOrLink ? (
              <div className="ann-detail">
                <span className="ann-detail__label">Where</span>
                {locationUrl ? (
                  <a
                    href={locationUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    {locationUrl} <ExternalLink size={12} />
                  </a>
                ) : (
                  <p>
                    <MapPin size={13} aria-hidden="true" />{" "}
                    {announcement.locationOrLink}
                  </p>
                )}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="ann-card__footer">
        <div className="ann-card__footer-main">
          {isPost ? (
            <button
              type="button"
              className="sp-text-button"
              onClick={() => onToggleSave(announcement)}
              disabled={busy}
            >
              <Bookmark
                size={14}
                fill={announcement.isSaved ? "currentColor" : "none"}
                aria-hidden="true"
              />
              {announcement.isSaved ? "Saved" : "Save post"}
            </button>
          ) : hasDetails ? (
            <button
              type="button"
              className="sp-text-button"
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
            >
              {expanded ? "Show less" : "Peek inside"}
              <ChevronDown
                size={15}
                className={expanded ? "is-rotated" : ""}
                aria-hidden="true"
              />
            </button>
          ) : (
            <span className="ann-card__posted">
              Posted {formatAnnouncementDate(announcement.publishStartAt)}
            </span>
          )}

          {onReport ? (
            <button
              type="button"
              className="ann-report-button"
              onClick={() => onReport(announcement)}
            >
              <Flag size={13} aria-hidden="true" />
              Report
            </button>
          ) : null}
        </div>

        {registrationUrl ? (
          <a
            href={registrationUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="ann-card__register"
          >
            Register <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        ) : null}
      </div>
    </article>
  );
}

export default AnnouncementCard;
