import { useCallback } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import useAnnouncements from "../hooks/useAnnouncements";

import type {
  Announcement,
  AnnouncementLifecycleState,
} from "../types/announcement.types";

import { formatAnnouncementDate } from "../utils/announcementDates";

import { ErrorState, LoadingState } from "../../../shared/components/PageState";
import Toast from "../../../shared/components/Toast";

import "./AnnouncementPage.css";
import "./MyAnnouncementsPage.css";

interface AnnouncementLocationState {
  notice?: string;
}

const LIFECYCLE_LABELS: Record<AnnouncementLifecycleState, string> = {
  draft: "Draft",
  published: "Published",
  closed: "Closed",
  withdrawn: "Withdrawn",
};

function editAnnouncementPath(id: string): string {
  return `/organizer/announcements/${encodeURIComponent(id)}/edit`;
}

function MyAnnouncementsPage() {
  const {
    announcements,
    isLoading,
    error,
    notice,
    pendingAction,
    publish,
    close,
    withdraw,
    remove,
    clearNotice,
    refetch,
  } = useAnnouncements();

  const location = useLocation();
  const navigate = useNavigate();

  const routeNotice =
    (location.state as AnnouncementLocationState | null)?.notice ?? null;

  const dismissNotice = useCallback(() => {
    clearNotice();

    if (routeNotice) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [clearNotice, routeNotice, navigate, location.pathname]);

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

  async function handleDelete(announcement: Announcement) {
    const confirmed = window.confirm(
      `Delete "${announcement.title}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    await remove(announcement.id);
  }

  if (isLoading) {
    return <LoadingState message="Loading announcements…" />;
  }

  if (error && announcements.length === 0) {
    return (
      <ErrorState
        title="Couldn't load your announcements"
        message={error}
        onRetry={() => void refetch()}
      />
    );
  }

  const isBusy = pendingAction !== null;

  return (
    <section className="announcement-page">
      <header className="announcement-page__head">
  <div>
    <h1>
      My <em>announcements</em>
    </h1>
  </div>

  {announcements.length > 0 && (
    <Link
      to="/organizer/announcements/new"
      className="announcement-page__add"
    >
      Add announcement
    </Link>
  )}
</header>

      {error && (
        <div className="announcement-page__error" role="alert">
          {error}
        </div>
      )}

      {(notice || routeNotice) && (
        <Toast
          message={notice ?? routeNotice ?? ""}
          onDismiss={dismissNotice}
        />
      )}

      <div className="announcement-stats" aria-label="Announcement statistics">
        <div className="announcement-stat">
          <span className="announcement-stat__label">
            Total announcements
          </span>
          <strong className="announcement-stat__value">
            {totalAnnouncements}
          </strong>
          <p className="announcement-stat__note">
            Across all lifecycle states.
          </p>
        </div>

        <div className="announcement-stat">
          <span className="announcement-stat__label">Total saves</span>
          <strong className="announcement-stat__value">
            {totalSaves ?? "—"}
          </strong>
          <p className="announcement-stat__note">
            {totalSaves === null
              ? "Save counts are not available from the current organizer API yet."
              : "Total saves across your announcements."}
          </p>
        </div>
      </div>

      {announcements.length === 0 ? (
        <div className="announcement-page__empty">
          <h3>No announcements yet</h3>
          <p>
            Create your first announcement to share an offer, event, or update
            with students.
          </p>
          <Link
            to="/organizer/announcements/new"
            className="announcement-page__add"
          >
            Add announcement
          </Link>
        </div>
      ) : (
        <div className="announcement-list">
          {announcements.map((announcement) => {
            const pendingType =
              pendingAction && pendingAction.id === announcement.id
                ? pendingAction.action
                : null;

            const canEdit =
              announcement.lifecycleState === "draft" ||
              announcement.lifecycleState === "published";

            return (
              <article
                key={announcement.id}
                className="announcement-card"
                aria-busy={pendingType !== null}
              >
                <div className="announcement-card__top">
                  <span className="announcement-card__category">
                    {announcement.category}
                  </span>

                  <span
                    className={`announcement-card__status announcement-card__status--${announcement.lifecycleState}`}
                  >
                    {LIFECYCLE_LABELS[announcement.lifecycleState]}
                  </span>
                </div>

                <h2>{announcement.title}</h2>

                <div className="announcement-card__dates">
                  <div className="announcement-card__date">
                    <span>Starts</span>
                    <strong>
                      {formatAnnouncementDate(announcement.publishStartAt)}
                    </strong>
                  </div>

                  <div className="announcement-card__date">
                    <span>Ends</span>
                    <strong>
                      {formatAnnouncementDate(announcement.publishEndAt)}
                    </strong>
                  </div>
                </div>

                <div className="announcement-card__footer">
                  <span
                    className="announcement-card__saves"
                    title={
                      typeof announcement.saveCount === "number"
                        ? undefined
                        : "Save counts are not available from the current organizer API yet."
                    }
                  >
                    Saves{" "}
                    <strong>
                      {typeof announcement.saveCount === "number"
                        ? announcement.saveCount
                        : "—"}
                    </strong>
                  </span>

                  <div className="announcement-card__actions">
                    {canEdit && (
                      <Link to={editAnnouncementPath(announcement.id)}>
                        Edit
                      </Link>
                    )}

                    {announcement.lifecycleState === "draft" && (
                      <button
                        type="button"
                        className="announcement-card__action--primary"
                        disabled={isBusy}
                        onClick={() => void publish(announcement.id)}
                      >
                        {pendingType === "publish"
                          ? "Publishing..."
                          : "Publish"}
                      </button>
                    )}

                    {announcement.lifecycleState === "published" && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void close(announcement.id)}
                        >
                          {pendingType === "close" ? "Closing..." : "Close"}
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void withdraw(announcement.id)}
                        >
                          {pendingType === "withdraw"
                            ? "Withdrawing..."
                            : "Withdraw"}
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      className="announcement-card__action--danger"
                      disabled={isBusy}
                      onClick={() => void handleDelete(announcement)}
                    >
                      {pendingType === "delete" ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default MyAnnouncementsPage;
