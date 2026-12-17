import { Link } from "react-router-dom";
import {
  Archive,
  Bookmark,
  CalendarClock,
  Eye,
  Loader2,
  Megaphone,
  MessageCircle,
  Pencil,
  Send,
  Sparkles,
  Trash2,
  Undo2,
} from "lucide-react";

import type { Announcement } from "../types/announcement.types";
import { formatAnnouncementDate } from "../utils/announcementDates";
import StatusBadge from "./ui/StatusBadge";
import { announcementCoverTone } from "./announcementCover";

export type AnnouncementPendingAction =
  | "publish"
  | "close"
  | "withdraw"
  | "delete"
  | null;

interface AnnouncementCoverProps {
  announcement: Announcement;
  imageUrl?: string | null;
  compact?: boolean;
}

export function AnnouncementCover({
  announcement,
  imageUrl,
  compact = false,
}: AnnouncementCoverProps) {
  const tone = announcementCoverTone(announcement.category || "campus");
  const cover = imageUrl ?? announcement.imageUrl;

  return (
    <div
      className={[
        "org-ann-cover",
        `org-ann-cover--${tone}`,
        compact ? "org-ann-cover--compact" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {cover ? (
        <img src={cover} alt="" className="org-ann-cover__image" />
      ) : (
        <>
          <span className="org-ann-cover__orb org-ann-cover__orb--one" aria-hidden="true" />
          <span className="org-ann-cover__orb org-ann-cover__orb--two" aria-hidden="true" />
          <span className="org-ann-cover__icon" aria-hidden="true">
            {tone === "amber" || tone === "rose" ? (
              <Sparkles size={compact ? 20 : 30} strokeWidth={1.7} />
            ) : (
              <Megaphone size={compact ? 20 : 30} strokeWidth={1.7} />
            )}
          </span>
        </>
      )}

      <div className="org-ann-cover__badges">
        <span className="org-chip org-chip--category">{announcement.category}</span>
        <StatusBadge state={announcement.lifecycleState} size="sm" />
      </div>
    </div>
  );
}

interface OrganizerAnnouncementCardProps {
  announcement: Announcement;
  pendingType?: AnnouncementPendingAction;
  isBusy?: boolean;
  compact?: boolean;
  coverPreview?: string | null;
  onPublish?: (id: string) => void;
  onClose?: (id: string) => void;
  onWithdraw?: (id: string) => void;
  onDelete?: (announcement: Announcement) => void;
}

function editPath(id: string): string {
  return `/organizer/announcements/${encodeURIComponent(id)}/edit`;
}

function Metric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Bookmark;
  label: string;
  value: number | undefined;
}) {
  const available = typeof value === "number";
  return (
    <span
      className="org-ann-metric"
      title={
        available
          ? `${label}: ${value}`
          : `${label} counts are not exposed by the current organizer API yet.`
      }
    >
      <Icon size={14} strokeWidth={2} aria-hidden="true" />
      <span>{label}</span>
      <strong>{available ? value : "—"}</strong>
    </span>
  );
}

function OrganizerAnnouncementCard({
  announcement,
  pendingType = null,
  isBusy = false,
  compact = false,
  coverPreview,
  onPublish,
  onClose,
  onWithdraw,
  onDelete,
}: OrganizerAnnouncementCardProps) {
  const canEdit =
    announcement.lifecycleState === "draft" ||
    announcement.lifecycleState === "published";

  if (compact) {
    return (
      <article
        className="org-announcement-card org-announcement-card--compact"
        aria-busy={pendingType !== null}
      >
        <AnnouncementCover
          announcement={announcement}
          imageUrl={coverPreview}
          compact
        />
        <div className="org-announcement-card__body">
          <h3>{announcement.title}</h3>
          <p className="org-announcement-card__dates-line">
            <CalendarClock size={13} aria-hidden="true" />
            {formatAnnouncementDate(announcement.publishStartAt)} —{" "}
            {formatAnnouncementDate(announcement.publishEndAt)}
          </p>
          {canEdit && (
            <Link
              to={editPath(announcement.id)}
              className="org-inline-link"
              aria-label={`Edit ${announcement.title}`}
            >
              Manage <span aria-hidden="true">→</span>
            </Link>
          )}
        </div>
      </article>
    );
  }

  return (
    <article
      className="org-announcement-card"
      aria-busy={pendingType !== null}
    >
      <AnnouncementCover announcement={announcement} imageUrl={coverPreview} />

      <div className="org-announcement-card__body">
        <h2>{announcement.title}</h2>
        <p className="org-announcement-card__description">
          {announcement.description}
        </p>

        <div className="org-announcement-card__dates">
          <div className="org-date-pill">
            <span>Starts</span>
            <strong>{formatAnnouncementDate(announcement.publishStartAt)}</strong>
          </div>
          <div className="org-date-pill">
            <span>Ends</span>
            <strong>{formatAnnouncementDate(announcement.publishEndAt)}</strong>
          </div>
        </div>

        <div className="org-announcement-card__metrics">
          <Metric
            icon={Bookmark}
            label="Saves"
            value={announcement.saveCount}
          />
          <Metric icon={Eye} label="Views" value={announcement.viewCount} />
          <Metric
            icon={MessageCircle}
            label="Comments"
            value={announcement.commentCount}
          />
        </div>

        <div className="org-announcement-card__actions">
          {canEdit && (
            <Link
              to={editPath(announcement.id)}
              className="org-action-btn"
              title="Edit announcement"
            >
              <Pencil size={14} aria-hidden="true" />
              Edit
            </Link>
          )}

          {announcement.lifecycleState === "draft" && onPublish && (
            <button
              type="button"
              className="org-action-btn org-action-btn--primary"
              disabled={isBusy}
              title="Publish announcement"
              onClick={() => onPublish(announcement.id)}
            >
              {pendingType === "publish" ? (
                <Loader2 size={14} className="org-spin" aria-hidden="true" />
              ) : (
                <Send size={14} aria-hidden="true" />
              )}
              {pendingType === "publish" ? "Publishing..." : "Publish"}
            </button>
          )}

          {announcement.lifecycleState === "published" && (
            <>
              {onClose && (
                <button
                  type="button"
                  className="org-action-btn"
                  disabled={isBusy}
                  title="Close announcement"
                  onClick={() => onClose(announcement.id)}
                >
                  {pendingType === "close" ? (
                    <Loader2 size={14} className="org-spin" aria-hidden="true" />
                  ) : (
                    <Archive size={14} aria-hidden="true" />
                  )}
                  {pendingType === "close" ? "Closing..." : "Close"}
                </button>
              )}

              {onWithdraw && (
                <button
                  type="button"
                  className="org-action-btn"
                  disabled={isBusy}
                  title="Unpublish (withdraw) announcement"
                  onClick={() => onWithdraw(announcement.id)}
                >
                  {pendingType === "withdraw" ? (
                    <Loader2 size={14} className="org-spin" aria-hidden="true" />
                  ) : (
                    <Undo2 size={14} aria-hidden="true" />
                  )}
                  {pendingType === "withdraw" ? "Unpublishing..." : "Unpublish"}
                </button>
              )}
            </>
          )}

          {onDelete && (
            <button
              type="button"
              className="org-action-btn org-action-btn--danger"
              disabled={isBusy}
              title="Delete announcement"
              onClick={() => onDelete(announcement)}
            >
              {pendingType === "delete" ? (
                <Loader2 size={14} className="org-spin" aria-hidden="true" />
              ) : (
                <Trash2 size={14} aria-hidden="true" />
              )}
              {pendingType === "delete" ? "Deleting..." : "Delete"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default OrganizerAnnouncementCard;
