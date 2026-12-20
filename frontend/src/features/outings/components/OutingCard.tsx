
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bookmark, Calendar, MapPin, UserRound } from "lucide-react";

import "../styles/discover-outings.css";
import {
  formatAcademicYearRange,
  formatAudienceLabel,
  formatOutingBudget,
  formatOutingDateTime,
} from "../utils/outingFormatters";
import { getOutingCoverSrc, handleOutingImageError } from "../utils/outingMedia";

import ReminderButton from "./ReminderButton";
export interface OutingCardItem {
  id?: string;
  title: string;
  imageUrl: string | null;
  startAt: string;
  budgetPerPerson: string | null;
  availablePlaces: number;
  host: {
    name: string;
  };
  interest: {
    name: string;
    category: string | null;
  };
  venue: {
    name: string;
    generalArea: string | null;
  };
  audienceGender?: string;
  minAcademicYear?: number | null;
  maxAcademicYear?: number | null;
  isSaved?: boolean;
  reminderEnabled?: boolean;
}

interface OutingCardProps {
  outing: OutingCardItem;
  detailTo: string;
  linkState?: unknown;
  onToggleSave?: () => void;
  isSaving?: boolean;
  onReminderChanged?: (saved: boolean, enabled: boolean) => void;
}

function OutingCard({
  outing,
  detailTo,
  linkState,
  onToggleSave,
  isSaving = false,
  onReminderChanged,
}: OutingCardProps) {
  const navigate = useNavigate();
  const [reminderBusy, setReminderBusy] = useState(false);
  const isFull = outing.availablePlaces <= 0;
  const hasAudience = Boolean(outing.audienceGender);
  const hasYearLimit =
    outing.minAcademicYear !== undefined &&
    outing.minAcademicYear !== null &&
    outing.maxAcademicYear !== undefined &&
    outing.maxAcademicYear !== null;

  return (
    <article
      className="discover-card discover-card--clickable"
      onClick={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest("a, button")) return;
        navigate(detailTo, { state: linkState });
      }}
    >
      <div className="discover-card__cover">
        <Link
          to={detailTo}
          state={linkState}
          className="discover-card__cover-link"
          aria-label={`View ${outing.title}`}
        >
          <img
            src={getOutingCoverSrc(outing.imageUrl)}
            alt={outing.title}
            className="discover-card__cover-img"
            loading="lazy"
              decoding="async"
            onError={handleOutingImageError}
          />
        </Link>

        <span className="discover-card__interest">
          {outing.interest.name}
          {outing.interest.category ? ` · ${outing.interest.category}` : ""}
        </span>

        <div className="outing-card-icons">
        {onToggleSave && outing.id && <ReminderButton outing={{ ...outing, id: outing.id, isSaved: Boolean(outing.isSaved), reminderEnabled: Boolean(outing.reminderEnabled) }} onChanged={onReminderChanged} disabled={isSaving || reminderBusy} onBusyChange={setReminderBusy} />}
        {onToggleSave && (
          <button
            type="button"
            className={`discover-save-button ${outing.isSaved ? "is-saved" : ""
              }`}
            onClick={onToggleSave}
            disabled={isSaving}
            aria-pressed={Boolean(outing.isSaved)}
            aria-label={
              outing.isSaved
                ? `Remove ${outing.title} from saved outings`
                : `Save ${outing.title}`
            }
            title={outing.isSaved ? "Saved" : "Save outing"}
          >
            <Bookmark
              size={17}
              fill={outing.isSaved ? "currentColor" : "none"}
            />
          </button>
        )}
        </div>
      </div>

      <div className="discover-card__body">

        {(hasAudience || hasYearLimit) && (
          <div className="discover-card__badges">
            {outing.audienceGender && (
              <span className="discover-card__pill">
                {formatAudienceLabel(outing.audienceGender)}
              </span>
            )}
            {hasYearLimit && (
              <span className="discover-card__pill discover-card__pill--muted">
                {formatAcademicYearRange(
                  outing.minAcademicYear ?? null,
                  outing.maxAcademicYear ?? null,
                )}
              </span>
            )}
          </div>
        )}

        <h3 className="discover-card__title">
          <Link
            to={detailTo}
            state={linkState}
            className="discover-card__title-link"
          >
            {outing.title}
          </Link>
        </h3>

        <div className="discover-card__meta">
          <div className="discover-card__meta-row">
            <Calendar size={14} aria-hidden="true" />
            <span>{formatOutingDateTime(outing.startAt)}</span>
          </div>

          <div className="discover-card__meta-row">
            <MapPin size={14} aria-hidden="true" />
            <span>
              {outing.venue.name}
              {outing.venue.generalArea ? ` · ${outing.venue.generalArea}` : ""}
            </span>
          </div>

          <div className="discover-card__meta-row">
            <UserRound size={14} aria-hidden="true" />
            <span>Hosted by {outing.host.name}</span>
          </div>
        </div>

        <div className="discover-card__footer">
          <div className="discover-card__pricing">
            <strong>{formatOutingBudget(outing.budgetPerPerson)}</strong>
            <span className={isFull ? "is-full" : undefined}>
              {isFull
                ? "Outing full"
                : `${outing.availablePlaces} ${outing.availablePlaces === 1 ? "seat" : "seats"
                } left`}
            </span>
          </div>

          <Link
            to={detailTo}
            state={linkState}
            className="discover-details-link"
          >
            View Outing →
          </Link>
        </div>
      </div>
    </article>
  );
}

export default OutingCard;
