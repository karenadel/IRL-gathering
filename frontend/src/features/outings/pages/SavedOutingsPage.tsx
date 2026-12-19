import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bell,
  BellOff,
  Bookmark,
  Calendar,
  MapPin,
  Megaphone,
  UserRound,
} from "lucide-react";

import StudentPageShell from "../../student-home/components/StudentPageShell";
import "../../student-home/styles/student-home.css";
import "../styles/discover-outings.css";
import "../styles/student-outings.css";
import "./saved-hub.css";
import { useAuth } from "../../auth/hooks/useAuth";
import {
  getApiError,
  type ApiError,
} from "../../../shared/utils/getErrorMessage";
import Toast from "../../../shared/components/Toast";
import {
  AnnouncementCardSkeleton,
  OutingCardSkeleton,
} from "../../../shared/components/Skeleton";
import AnnouncementCard from "../../announcements/components/AnnouncementCard";
import {
  getSavedAnnouncements,
  unsaveAnnouncement,
  type StudentAnnouncement,
} from "../../announcements/api/announcements.api";
import {
  getSavedOutings,
  setOutingReminder,
  unsaveOuting,
} from "../services/outingService";
import type { SavedOutingItem } from "../types/outing.types";
import {
  formatOutingBudget,
  formatOutingDateTime,
} from "../utils/outingFormatters";
import {
  getOutingCoverSrc,
  handleOutingImageError,
} from "../utils/outingMedia";

type SavedScope = "upcoming" | "past" | "reminders";
type HubTab = "outings" | "announcements";
type ToastState = { label?: string; message: string } | null;

function SavedOutingsPanel({
  onToast,
}: {
  onToast: (toast: ToastState) => void;
}) {
  const { user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();

  const canLoad =
    !authLoading && Boolean(user && user.role === "student" && user.emailVerified);

  const [scope, setScope] = useState<SavedScope>("upcoming");
  const [page, setPage] = useState(1);
  const [retryCount, setRetryCount] = useState(0);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});

  const fetchKey = `saved|scope=${scope}|page=${page}|retry=${retryCount}`;

  const [savedState, setSavedState] = useState<{
    key: string;
    outings: SavedOutingItem[];
    totalPages: number;
    currentPage: number;
    error: ApiError | null;
  }>({
    key: "",
    outings: [],
    totalPages: 1,
    currentPage: 1,
    error: null,
  });

  useEffect(() => {
    if (!canLoad) return;
    let cancelled = false;

    getSavedOutings(scope, page)
      .then((res) => {
        if (cancelled) return;
        setSavedState({
          key: fetchKey,
          outings: res.outings,
          totalPages: res.pagination.totalPages,
          currentPage: res.pagination.page,
          error: null,
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setSavedState({
          key: fetchKey,
          outings: [],
          totalPages: 1,
          currentPage: 1,
          error: getApiError(error),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [canLoad, scope, page, retryCount, fetchKey]);

  const isLoading = authLoading || (canLoad && savedState.key !== fetchKey);

  const handleUnsave = async (outing: SavedOutingItem) => {
    if (busyIds[outing.id]) return;
    setBusyIds((prev) => ({ ...prev, [outing.id]: true }));

    try {
      await unsaveOuting(outing.id);
      setSavedState((prev) => ({
        ...prev,
        outings: prev.outings.filter((item) => item.id !== outing.id),
      }));
      onToast({
        label: "Removed",
        message: `Removed "${outing.title}" from saved outings.`,
      });
    } catch (error) {
      onToast({
        label: "Unable to update",
        message: getApiError(error).message,
      });
    } finally {
      setBusyIds((prev) => ({ ...prev, [outing.id]: false }));
    }
  };

  const handleToggleReminder = async (outing: SavedOutingItem) => {
    if (busyIds[outing.id]) return;
    setBusyIds((prev) => ({ ...prev, [outing.id]: true }));
    const nextEnabled = !outing.reminderEnabled;

    try {
      const updated = await setOutingReminder(outing.id, nextEnabled);
      setSavedState((prev) => ({
        ...prev,
        outings:
          scope === "reminders" && !updated.reminderEnabled
            ? prev.outings.filter((item) => item.id !== outing.id)
            : prev.outings.map((item) =>
                item.id === outing.id
                  ? { ...item, reminderEnabled: updated.reminderEnabled }
                  : item,
              ),
      }));
      onToast({
        label: updated.reminderEnabled ? "Reminder on" : "Reminder off",
        message: updated.reminderEnabled
          ? `We'll nudge you before "${outing.title}" starts.`
          : `Reminder turned off for "${outing.title}".`,
      });
    } catch (error) {
      onToast({
        label: "Unable to update",
        message: getApiError(error).message,
      });
    } finally {
      setBusyIds((prev) => ({ ...prev, [outing.id]: false }));
    }
  };

  return (
    <div className="saved-panel">
      <div className="saved-panel__bar">
        <div className="sp-tabs" role="tablist" aria-label="Saved outings filter">
          <button
            type="button"
            role="tab"
            aria-selected={scope === "upcoming"}
            className={`sp-tab ${scope === "upcoming" ? "is-active" : ""}`}
            onClick={() => {
              setScope("upcoming");
              setPage(1);
            }}
          >
            Upcoming
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === "reminders"}
            className={`sp-tab ${scope === "reminders" ? "is-active" : ""}`}
            onClick={() => {
              setScope("reminders");
              setPage(1);
            }}
          >
            <Bell size={14} aria-hidden="true" />
            With reminders
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scope === "past"}
            className={`sp-tab ${scope === "past" ? "is-active" : ""}`}
            onClick={() => {
              setScope("past");
              setPage(1);
            }}
          >
            Past
          </button>
        </div>

        <Link to="/student/discover" className="sp-button sp-button--primary">
          Browse Discover
        </Link>
      </div>

      {scope !== "past" ? (
        <div className="saved-reminder-note">
          <span className="saved-reminder-note__icon" aria-hidden="true">
            <Bell size={17} />
          </span>
          <p>
            <strong>Reminders are for outings.</strong> Toggle the bell on a
            saved outing and we&apos;ll nudge you before it starts.
          </p>
        </div>
      ) : null}

      {isLoading ? (
        <div className="discover-grid saved-outings-grid" role="status" aria-label="Loading saved outings">
          {[0, 1, 2].map((index) => (
            <OutingCardSkeleton key={index} />
          ))}
        </div>
      ) : savedState.error ? (
        <div className="sp-state sp-state--error" role="alert">
          <span className="sp-state__emoji" aria-hidden="true">
            🎟️
          </span>
          <strong>We couldn&apos;t open your saved outings</strong>
          <span>{savedState.error.message}</span>
          <button
            type="button"
            className="sp-button sp-button--primary"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Try again
          </button>
        </div>
      ) : savedState.outings.length === 0 ? (
        <div className="sp-state">
          <span className="sp-state__emoji" aria-hidden="true">
            🔖
          </span>
          <strong>
            {scope === "reminders"
              ? "No reminders switched on yet"
              : "No saved outings here"}
          </strong>
          <span>
            {scope === "reminders"
              ? "Save an upcoming outing and tap “Remind me” to see it here."
              : "Tap the bookmark on any outing in Discover and it will wait for you here."}
          </span>
          <Link to="/student/discover" className="sp-button sp-button--primary">
            Discover outings
          </Link>
        </div>
      ) : (
        <div className="discover-grid saved-outings-grid">
          {savedState.outings.map((outing) => {
            const detailPath = `/student/outings/${outing.id}`;
            const isBusy = Boolean(busyIds[outing.id]);
            return (
              <article
                className="discover-card discover-card--clickable saved-outing-card"
                key={outing.id}
                onClick={(event) => {
                  if ((event.target as HTMLElement).closest("a, button")) {
                    return;
                  }
                  navigate(detailPath);
                }}
              >
                <div className="discover-card__cover">
                  <Link
                    to={detailPath}
                    className="discover-card__cover-link"
                    aria-label={`View ${outing.title}`}
                  >
                    <img
                      src={getOutingCoverSrc(outing.imageUrl)}
                      alt={outing.title}
                      className="discover-card__cover-img"
                      onError={handleOutingImageError}
                    />
                  </Link>
                  <span className="discover-card__interest">
                    {outing.interest.name}
                  </span>
                  <button
                    type="button"
                    className="discover-save-button is-saved"
                    onClick={() => handleUnsave(outing)}
                    disabled={isBusy}
                    aria-label={`Remove ${outing.title} from saved outings`}
                    title="Remove from saved"
                  >
                    <Bookmark size={17} fill="currentColor" />
                  </button>
                </div>

                <div className="discover-card__body">
                  <h2 className="discover-card__title">
                    <Link
                      to={detailPath}
                      className="discover-card__title-link"
                    >
                      {outing.title}
                    </Link>
                  </h2>

                  <div className="discover-card__meta">
                    <div className="discover-card__meta-row">
                      <Calendar size={14} aria-hidden="true" />
                      <span>{formatOutingDateTime(outing.startAt)}</span>
                    </div>
                    <div className="discover-card__meta-row">
                      <MapPin size={14} aria-hidden="true" />
                      <span>{outing.venue.name}</span>
                    </div>
                    <div className="discover-card__meta-row">
                      <UserRound size={14} aria-hidden="true" />
                      <span>
                        Hosted by {outing.host.name} ·{" "}
                        {formatOutingBudget(outing.budgetPerPerson)}
                      </span>
                    </div>
                  </div>

                  <div className="discover-card__footer">
                    {scope !== "past" ? (
                      <button
                        type="button"
                        className={`student-reminder-btn ${
                          outing.reminderEnabled ? "is-enabled" : ""
                        }`}
                        disabled={isBusy}
                        onClick={() => handleToggleReminder(outing)}
                      >
                        {outing.reminderEnabled ? (
                          <>
                            <Bell size={14} aria-hidden="true" />
                            Reminder on
                          </>
                        ) : (
                          <>
                            <BellOff size={14} aria-hidden="true" />
                            Remind me
                          </>
                        )}
                      </button>
                    ) : (
                      <span className="discover-card__pricing">
                        <span>Past outing</span>
                      </span>
                    )}

                    <Link to={detailPath} className="discover-details-link">
                      View Outing →
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!isLoading && !savedState.error && savedState.totalPages > 1 && (
        <nav
          className="discover-pagination"
          aria-label="Saved outings pagination"
        >
          <button
            type="button"
            className="discover-page-button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            ← Previous
          </button>
          <span className="discover-page-info">
            Page {savedState.currentPage} of {savedState.totalPages}
          </span>
          <button
            type="button"
            className="discover-page-button"
            disabled={page >= savedState.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next →
          </button>
        </nav>
      )}
    </div>
  );
}

function SavedAnnouncementsPanel({
  onToast,
}: {
  onToast: (toast: ToastState) => void;
}) {
  const { user, isLoading: authLoading } = useAuth();
  const canLoad =
    !authLoading && Boolean(user && user.role === "student" && user.emailVerified);

  const [retryCount, setRetryCount] = useState(0);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const fetchKey = `saved-announcements|${retryCount}`;
  const [state, setState] = useState<{
    key: string;
    items: StudentAnnouncement[];
    error: string | null;
  }>({ key: "", items: [], error: null });

  useEffect(() => {
    if (!canLoad) return;
    let cancelled = false;

    getSavedAnnouncements()
      .then((items) => {
        if (cancelled) return;
        setState({ key: fetchKey, items, error: null });
      })
      .catch((error) => {
        if (cancelled) return;
        setState({
          key: fetchKey,
          items: [],
          error: getApiError(error).message,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [canLoad, retryCount, fetchKey]);

  const isLoading = authLoading || (canLoad && state.key !== fetchKey);

  const handleUnsave = async (announcement: StudentAnnouncement) => {
    if (busyIds[announcement.id]) return;
    setBusyIds((previous) => ({ ...previous, [announcement.id]: true }));
    try {
      await unsaveAnnouncement(announcement.id);
      setState((previous) => ({
        ...previous,
        items: previous.items.filter((item) => item.id !== announcement.id),
      }));
      onToast({
        label: "Removed",
        message: `"${announcement.title}" was removed from saved announcements.`,
      });
    } catch (error) {
      onToast({
        label: "Couldn't update",
        message: getApiError(error).message,
      });
    } finally {
      setBusyIds((previous) => ({ ...previous, [announcement.id]: false }));
    }
  };

  return (
    <div className="saved-panel">
      <div className="saved-panel__bar">
        <p className="saved-panel__caption">
          Announcements you bookmarked from the noticeboard.
        </p>
        <Link to="/student/announcements" className="sp-button sp-button--primary">
          Browse announcements
        </Link>
      </div>

      {isLoading ? (
        <div className="ann-grid saved-ann-grid" role="status" aria-label="Loading saved announcements">
          {[0, 1].map((index) => (
            <AnnouncementCardSkeleton key={index} variant="card" />
          ))}
        </div>
      ) : state.error ? (
        <div className="sp-state sp-state--error" role="alert">
          <span className="sp-state__emoji" aria-hidden="true">
            📭
          </span>
          <strong>We couldn&apos;t open your saved announcements</strong>
          <span>{state.error}</span>
          <button
            type="button"
            className="sp-button sp-button--primary"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Try again
          </button>
        </div>
      ) : state.items.length === 0 ? (
        <div className="sp-state">
          <span className="sp-state__emoji" aria-hidden="true">
            📌
          </span>
          <strong>No announcements saved yet</strong>
          <span>
            Found something interesting on the noticeboard? Tap its bookmark
            and it will show up here.
          </span>
          <Link
            to="/student/announcements"
            className="sp-button sp-button--primary"
          >
            Open the noticeboard
          </Link>
        </div>
      ) : (
        <div className="ann-grid saved-ann-grid">
          {state.items.map((announcement) => (
            <AnnouncementCard
              key={announcement.id}
              announcement={announcement}
              busy={Boolean(busyIds[announcement.id])}
              onToggleSave={(item) => void handleUnsave(item)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SavedOutingsPage() {
  const [hubTab, setHubTab] = useState<HubTab>("outings");
  const [toast, setToast] = useState<ToastState>(null);

  return (
    <StudentPageShell className="saved-hub">
      <section className="sp-hero saved-hero">
        <span className="sp-hero__sun" aria-hidden="true" />
        <div className="saved-hero__copy">
          <span className="sp-eyebrow">
            <Bookmark size={13} aria-hidden="true" />
            Your little collection
          </span>
          <h1 className="sp-title">
            Saved for
            <br />
            <em>a rainy day.</em>
          </h1>
          <p className="sp-subtitle">
            Outings you want to remember, reminders so you don&apos;t miss them,
            and campus announcements worth a second look.
          </p>
        </div>

        <div className="saved-hero__tape" aria-hidden="true">
          <span>keep this one!</span>
        </div>
      </section>

      <div className="saved-hub__tabs">
        <div className="sp-tabs" role="tablist" aria-label="Saved collection">
          <button
            type="button"
            role="tab"
            aria-selected={hubTab === "outings"}
            className={`sp-tab ${hubTab === "outings" ? "is-active" : ""}`}
            onClick={() => setHubTab("outings")}
          >
            <Calendar size={14} aria-hidden="true" />
            Outings &amp; reminders
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={hubTab === "announcements"}
            className={`sp-tab ${hubTab === "announcements" ? "is-active" : ""}`}
            onClick={() => setHubTab("announcements")}
          >
            <Megaphone size={14} aria-hidden="true" />
            Announcements
          </button>
        </div>
      </div>

      {hubTab === "outings" ? (
        <SavedOutingsPanel onToast={setToast} />
      ) : (
        <SavedAnnouncementsPanel onToast={setToast} />
      )}

      {toast ? (
        <Toast
          label={toast.label}
          message={toast.message}
          onDismiss={() => setToast(null)}
        />
      ) : null}
    </StudentPageShell>
  );
}

export default SavedOutingsPage;
