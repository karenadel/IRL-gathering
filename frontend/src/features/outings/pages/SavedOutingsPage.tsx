import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, BellOff, Bookmark, Calendar, MapPin, UserRound } from "lucide-react";

import StudentSidebar from "../../student-home/components/StudentSidebar";
import "../../student-home/styles/student-home.css";
import "../styles/discover-outings.css";
import "../styles/student-outings.css";
import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError, type ApiError } from "../../../shared/utils/getErrorMessage";
import Toast from "../../../shared/components/Toast";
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
import { getOutingCoverSrc, handleOutingImageError } from "../utils/outingMedia";

type SavedScope = "upcoming" | "past" | "reminders";

function SavedOutingsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();

  const canLoad =
    !authLoading && Boolean(user && user.role === "student" && user.emailVerified);

  const [scope, setScope] = useState<SavedScope>("upcoming");
  const [page, setPage] = useState(1);
  const [retryCount, setRetryCount] = useState(0);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<{ label?: string; message: string } | null>(
    null,
  );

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
  }, [canLoad, scope, page, fetchKey]);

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
      setToast({
        label: "Removed",
        message: `Removed "${outing.title}" from saved outings.`,
      });
    } catch (error) {
      setToast({ label: "Unable to update", message: getApiError(error).message });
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
      setToast({
        label: updated.reminderEnabled ? "Reminder on" : "Reminder off",
        message: updated.reminderEnabled
          ? `Reminder enabled for "${outing.title}".`
          : `Reminder turned off for "${outing.title}".`,
      });
    } catch (error) {
      setToast({ label: "Unable to update", message: getApiError(error).message });
    } finally {
      setBusyIds((prev) => ({ ...prev, [outing.id]: false }));
    }
  };

  return (
    <div className="student-home-layout">
      <StudentSidebar />

      <main className="student-home-main">
        <div className="student-outings-page">
          <header className="student-outings-header">
            <div>
              <span className="dashboard-eyebrow">Bookmarks</span>
              <h1>Saved Outings</h1>
              <p>
                Keep track of outings you want to revisit and manage reminder
                preferences.
              </p>
            </div>

            <Link to="/student/discover" className="discover-host-button">
              Browse Discover
            </Link>
          </header>

          <div className="student-outings-tabs">
            <div className="student-tab-group" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={scope === "upcoming"}
                className={`student-tab-btn ${scope === "upcoming" ? "is-active" : ""}`}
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
                className={`student-tab-btn ${scope === "reminders" ? "is-active" : ""}`}
                onClick={() => {
                  setScope("reminders");
                  setPage(1);
                }}
              >
                With Reminders
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={scope === "past"}
                className={`student-tab-btn ${scope === "past" ? "is-active" : ""}`}
                onClick={() => {
                  setScope("past");
                  setPage(1);
                }}
              >
                Past
              </button>
            </div>
          </div>

          {isLoading ? (
            <div className="dashboard-state-box" role="status">
              <span>Loading saved outings...</span>
            </div>
          ) : savedState.error ? (
            <div
              className="dashboard-state-box dashboard-state-box--error"
              role="alert"
            >
              <span>{savedState.error.message}</span>
              <button
                type="button"
                className="dashboard-retry-button"
                onClick={() => setRetryCount((count) => count + 1)}
              >
                Retry
              </button>
            </div>
          ) : savedState.outings.length === 0 ? (
            <div className="discover-empty">
              <h2>No saved outings here</h2>
              <p>
                Tap the bookmark icon on any outing in Discover or Outing Details
                to save it here.
              </p>
              <Link to="/student/discover" className="discover-host-button">
                Discover Outings
              </Link>
            </div>
          ) : (
            <div className="discover-grid">
              {savedState.outings.map((outing) => {
                const detailPath = `/student/outings/${outing.id}`;
                const isBusy = Boolean(busyIds[outing.id]);
                return (
                  <article
                    className="discover-card discover-card--clickable"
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
      </main>

      {toast && (
        <Toast
          label={toast.label}
          message={toast.message}
          onDismiss={() => setToast(null)}
        />
      )}
    </div>
  );
}

export default SavedOutingsPage;
