import { useEffect, useState, type FormEvent } from "react";
import {
  Bookmark,
  Flame,
  Megaphone,
  Search,
  Sparkles,
  X,
} from "lucide-react";

import StudentPageShell from "../../student-home/components/StudentPageShell";
import Toast from "../../../shared/components/Toast";
import Modal from "../../admin/components/Modal";
import {
  submitReport,
  type ReportSeverity,
} from "../../reports/api/reports.api";
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue";
import {
  AnnouncementCardSkeleton,
  Skeleton,
} from "../../../shared/components/Skeleton";
import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import AnnouncementCard from "../components/AnnouncementCard";
import {
  getAnnouncements,
  getSavedAnnouncements,
  saveAnnouncement,
  unsaveAnnouncement,
  type StudentAnnouncement,
} from "../api/announcements.api";
import "./announcements.css";

type BoardView = "all" | "saved";

interface BoardState {
  key: string;
  items: StudentAnnouncement[];
  error: string | null;
}

function AnnouncementsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const canLoad =
    !authLoading && Boolean(user && user.role === "student" && user.emailVerified);

  const [view, setView] = useState<BoardView>("all");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [hotRetryCount, setHotRetryCount] = useState(0);
  const [categories, setCategories] = useState<string[]>([]);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ label?: string; message: string } | null>(
    null,
  );

  // Report modal state
  const [reportTarget, setReportTarget] = useState<StudentAnnouncement | null>(
    null,
  );
  const [reportSeverity, setReportSeverity] = useState<ReportSeverity>("medium");
  const [reportReason, setReportReason] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState("");

  const debouncedSearch = useDebouncedValue(search, 300);
  const querySearch = view === "all" ? debouncedSearch.trim() : "";
  const queryCategory = view === "all" ? category : "";
  const fetchKey = `${view}|${querySearch}|${queryCategory}|${retryCount}`;
  const hotFetchKey = `hot|${hotRetryCount}`;

  const [board, setBoard] = useState<BoardState>({
    key: "",
    items: [],
    error: null,
  });

  const [hottest, setHottest] = useState<BoardState>({
    key: "",
    items: [],
    error: null,
  });

  useEffect(() => {
    if (!canLoad) return;
    const controller = new AbortController();

    getAnnouncements({ sort: "most_saved", limit: 3 }, controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return;
        setHottest({ key: hotFetchKey, items, error: null });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setHottest({
          key: hotFetchKey,
          items: [],
          error: getApiError(error).message,
        });
      });

    return () => controller.abort();
  }, [canLoad, hotRetryCount, hotFetchKey]);

  useEffect(() => {
    if (!canLoad) return;
    const controller = new AbortController();

    const request =
      view === "saved"
        ? getSavedAnnouncements(controller.signal)
        : getAnnouncements({
            search: querySearch || undefined,
            category: queryCategory || undefined,
          }, controller.signal);

    request
      .then((items) => {
        if (controller.signal.aborted) return;
        setBoard({ key: fetchKey, items, error: null });
        if (view === "all" && !querySearch && !queryCategory) {
          setCategories(Array.from(new Set(items.map((item) => item.category).filter(Boolean)))
            .sort((left, right) => left.localeCompare(right)));
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setBoard({
          key: fetchKey,
          items: [],
          error: getApiError(error).message,
        });
      });

    return () => controller.abort();
  }, [canLoad, view, querySearch, queryCategory, retryCount, fetchKey]);

  const isLoading = authLoading || (canLoad && board.key !== fetchKey);
  const isHottestLoading = authLoading || (canLoad && hottest.key !== hotFetchKey);

  const visibleItems = (() => {
    if (view !== "saved") return board.items;
    const term = debouncedSearch.trim().toLowerCase();
    return board.items.filter((item) => {
      const matchesCategory = !category || item.category === category;
      const matchesSearch =
        !term ||
        item.title.toLowerCase().includes(term) ||
        item.description.toLowerCase().includes(term) ||
        item.organization.name.toLowerCase().includes(term) ||
        (item.promoCode ?? "").toLowerCase().includes(term);
      return matchesCategory && matchesSearch;
    });
  })();

  const hasFilters = Boolean(search.trim() || category);

  const clearFilters = () => {
    setSearch("");
    setCategory("");
  };

  const handleJumpToAnnouncement = (announcement: StudentAnnouncement) => {
    if (view !== "all") {
      setView("all");
    }
    const alreadyVisible =
      view === "all" && visibleItems.some((item) => item.id === announcement.id);
    if (!alreadyVisible && (search.trim() || category)) {
      setSearch("");
      setCategory("");
    }
    setHighlightedId(announcement.id);
  };

  useEffect(() => {
    if (!highlightedId || isLoading) return;
    const target = document.getElementById(`announcement-${highlightedId}`);
    if (!target) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    target.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "center",
    });

    const timer = window.setTimeout(() => {
      setHighlightedId((current) =>
        current === highlightedId ? null : current,
      );
    }, 2400);

    return () => window.clearTimeout(timer);
  }, [highlightedId, isLoading, visibleItems]);

  const handleToggleSave = async (announcement: StudentAnnouncement) => {
    if (busyIds[announcement.id]) return;
    const nextSaved = !announcement.isSaved;
    setBusyIds((previous) => ({ ...previous, [announcement.id]: true }));

    try {
      if (nextSaved) {
        const result = await saveAnnouncement(announcement.id);
        setBoard((previous) => ({
          ...previous,
          items: previous.items.map((item) =>
            item.id === announcement.id
              ? {
                  ...item,
                  isSaved: true,
                  savedAt: result.savedAt,
                  savedCount:
                    typeof item.savedCount === "number"
                      ? item.savedCount + 1
                      : item.savedCount,
                }
              : item,
          ),
        }));
        setHotRetryCount((count) => count + 1);
        setToast({
          label: "Saved for later",
          message: `"${announcement.title}" is in your saved announcements.`,
        });
      } else {
        await unsaveAnnouncement(announcement.id);
        setBoard((previous) => ({
          ...previous,
          items:
            view === "saved"
              ? previous.items.filter((item) => item.id !== announcement.id)
              : previous.items.map((item) =>
                  item.id === announcement.id
                    ? {
                        ...item,
                        isSaved: false,
                        savedAt: null,
                        savedCount:
                          typeof item.savedCount === "number"
                            ? Math.max(0, item.savedCount - 1)
                            : item.savedCount,
                      }
                    : item,
                ),
        }));
        setHotRetryCount((count) => count + 1);
        setToast({
          label: "Removed",
          message: `"${announcement.title}" was removed from saved announcements.`,
        });
      }
    } catch (error) {
      setToast({
        label: "Couldn't update",
        message: getApiError(error).message,
      });
    } finally {
      setBusyIds((previous) => ({ ...previous, [announcement.id]: false }));
    }
  };

  const handleOpenReport = (announcement: StudentAnnouncement) => {
    setReportSeverity("medium");
    setReportReason("");
    setReportError("");
    setReportTarget(announcement);
  };

  const handleSubmitReport = async (event: FormEvent) => {
    event.preventDefault();
    if (!reportTarget || reportBusy) return;

    const trimmedReason = reportReason.trim();
    if (trimmedReason.length < 10) {
      setReportError("Please provide at least 10 characters explaining the issue.");
      return;
    }

    const numericId = Number(reportTarget.id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      setReportError("Unable to identify this announcement for reporting.");
      return;
    }

    setReportBusy(true);
    setReportError("");

    try {
      await submitReport({
        targetType: "announcement",
        targetId: numericId,
        severity: reportSeverity,
        reason: trimmedReason,
      });
      setReportTarget(null);
      setToast({
        label: "Report submitted",
        message: "Thank you. Moderators have received your announcement report.",
      });
    } catch (error) {
      setReportError(getApiError(error).message);
    } finally {
      setReportBusy(false);
    }
  };

  return (
    <StudentPageShell className="ann-page">
      <section className="sp-hero ann-hero">
        <span className="sp-hero__sun" aria-hidden="true" />
        <div className="ann-hero__copy">
          <span className="sp-eyebrow">
            <Megaphone size={13} aria-hidden="true" />
            Campus noticeboard
          </span>
          <h1 className="sp-title">
            Good things are
            <br />
            <em>happening on campus.</em>
          </h1>
          <p className="sp-subtitle">
            Workshops, club nights, student offers and everything in between.
            Save the ones you love so you can find them again.
          </p>
        </div>

        <div className="ann-hero__sticker" aria-hidden="true">
          <span className="ann-hero__sticker-pin" />
          <Megaphone size={38} strokeWidth={1.5} />
          <span className="ann-hero__sticker-text">don&apos;t miss out!</span>
        </div>
      </section>

      <div className="ann-toolbar">
        <label className="ann-search">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Search announcements</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search offers, clubs, workshops…"
          />
          {search ? (
            <button
              type="button"
              className="ann-search__clear"
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          ) : null}
        </label>

        <div className="sp-tabs" role="tablist" aria-label="Announcement view">
          <button
            type="button"
            role="tab"
            aria-selected={view === "all"}
            className={`sp-tab ${view === "all" ? "is-active" : ""}`}
            onClick={() => setView("all")}
          >
            <Sparkles size={14} aria-hidden="true" />
            All
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "saved"}
            className={`sp-tab ${view === "saved" ? "is-active" : ""}`}
            onClick={() => setView("saved")}
          >
            <Bookmark size={14} aria-hidden="true" />
            Saved
          </button>
        </div>
      </div>

      {categories.length > 0 ? (
        <div className="ann-category-row" aria-label="Filter by category">
          <button
            type="button"
            className={`ann-category ${category === "" ? "is-active" : ""}`}
            onClick={() => setCategory("")}
            aria-pressed={category === ""}
          >
            All categories
          </button>
          {categories.map((name) => (
            <button
              key={name}
              type="button"
              className={`ann-category ${category === name ? "is-active" : ""}`}
              onClick={() => setCategory(category === name ? "" : name)}
              aria-pressed={category === name}
            >
              {name}
            </button>
          ))}
        </div>
      ) : null}

      <div className="ann-results-line">
        <span>
          {isLoading
            ? "Fetching the latest notices…"
            : `${visibleItems.length} ${
                visibleItems.length === 1 ? "notice" : "notices"
              }${view === "saved" ? " in your saves" : " on the board"}`}
        </span>
        {hasFilters ? (
          <button
            type="button"
            className="sp-text-button"
            onClick={clearFilters}
          >
            Clear filters <X size={13} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {isLoading ? (
        <div className="ann-board-layout" role="status" aria-label="Loading announcements">
          <div className="ann-feed">
            {[0, 1, 2].map((index) => (
              <AnnouncementCardSkeleton key={index} />
            ))}
          </div>
          <aside className="ann-hot-aside" aria-hidden="true">
            <div className="ann-hot-card">
              <div className="ann-hot-card__head">
                <Skeleton width={42} height={42} radius={14} />
                <div className="sk-ann-org">
                  <Skeleton width={110} height={10} radius={999} />
                  <Skeleton width={168} height={18} radius={6} />
                </div>
              </div>
              <div className="ann-hot-skeleton">
                {[0, 1, 2].map((index) => (
                  <div className="ann-hot-skeleton__row" key={index}>
                    <Skeleton width={26} height={26} radius={9} />
                    <div className="ann-hot-skeleton__copy">
                      <Skeleton width="78%" height={12} radius={999} />
                      <Skeleton width="56%" height={10} radius={999} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      ) : board.error ? (
        <div className="sp-state sp-state--error" role="alert">
          <span className="sp-state__emoji" aria-hidden="true">
            📭
          </span>
          <strong>The noticeboard is taking a nap</strong>
          <span>{board.error}</span>
          <button
            type="button"
            className="sp-button sp-button--primary"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Try again
          </button>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="sp-state">
          <span className="sp-state__emoji" aria-hidden="true">
            {view === "saved" ? "🔖" : "🪧"}
          </span>
          <strong>
            {view === "saved"
              ? "Nothing saved here yet"
              : hasFilters
                ? "No notices match that search"
                : "The board is quiet for now"}
          </strong>
          <span>
            {view === "saved"
              ? "Tap the bookmark on any announcement and it will wait for you here."
              : hasFilters
                ? "Try a different word or clear the filters to see everything."
                : "New campus announcements will show up here as soon as they go live."}
          </span>
          {view === "saved" ? (
            <button
              type="button"
              className="sp-button sp-button--primary"
              onClick={() => setView("all")}
            >
              Browse announcements
            </button>
          ) : hasFilters ? (
            <button
              type="button"
              className="sp-button sp-button--primary"
              onClick={clearFilters}
            >
              Clear filters
            </button>
          ) : null}
        </div>
      ) : view === "saved" ? (
        <div className="ann-grid">
          {visibleItems.map((announcement) => (
            <AnnouncementCard
              key={announcement.id}
              announcement={announcement}
              variant="card"
              busy={Boolean(busyIds[announcement.id])}
              onToggleSave={(item) => void handleToggleSave(item)}
              onReport={handleOpenReport}
            />
          ))}
        </div>
      ) : (
        <div className="ann-board-layout">
          <div className="ann-feed">
            {visibleItems.map((announcement) => (
              <AnnouncementCard
                key={announcement.id}
                id={`announcement-${announcement.id}`}
                highlighted={highlightedId === announcement.id}
                announcement={announcement}
                variant="post"
                busy={Boolean(busyIds[announcement.id])}
                onToggleSave={(item) => void handleToggleSave(item)}
                onReport={handleOpenReport}
              />
            ))}
          </div>

          <aside className="ann-hot-aside" aria-label="Hottest announcements">
            <div className="ann-hot-card">
              <div className="ann-hot-card__head">
                <span className="ann-hot-card__icon" aria-hidden="true">
                  <Flame size={18} />
                </span>
                <div>
                  <span className="sp-eyebrow">Top 3 most saved</span>
                  <h2>Hottest announcements</h2>
                </div>
              </div>

              {isHottestLoading ? (
                <div className="ann-hot-skeleton" role="status" aria-label="Loading top announcements">
                  {[0, 1, 2].map((index) => (
                    <div className="ann-hot-skeleton__row" key={index} aria-hidden="true">
                      <Skeleton width={26} height={26} radius={9} />
                      <div className="ann-hot-skeleton__copy">
                        <Skeleton width="78%" height={12} radius={999} />
                        <Skeleton width="56%" height={10} radius={999} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : hottest.error ? (
                <div className="ann-hot-card__error" role="alert">
                  <p>{hottest.error}</p>
                  <button
                    type="button"
                    className="sp-text-button"
                    onClick={() => setHotRetryCount((count) => count + 1)}
                  >
                    Try again
                  </button>
                </div>
              ) : hottest.items.length === 0 ? (
                <p className="ann-hot-card__status">
                  No active announcements right now.
                </p>
              ) : (
                <ol className="ann-hot-list">
                  {hottest.items.map((item, index) => (
                    <li key={item.id} className="ann-hot-item">
                      <button
                        type="button"
                        className="ann-hot-item__link"
                        onClick={() => handleJumpToAnnouncement(item)}
                        aria-label={`Jump to ${item.title}`}
                      >
                        <span className="ann-hot-item__rank">#{index + 1}</span>
                        <div className="ann-hot-item__copy">
                          <strong>{item.title}</strong>
                          <span>
                            {item.organization.name} · {item.category}
                          </span>
                          <small>
                            {item.savedCount ?? 0}{" "}
                            {(item.savedCount ?? 0) === 1 ? "save" : "saves"}
                          </small>
                        </div>
                      </button>
                      <button
                        type="button"
                        className={`ann-hot-item__save ${
                          item.isSaved ? "is-saved" : ""
                        }`}
                        disabled={Boolean(busyIds[item.id])}
                        onClick={() => void handleToggleSave(item)}
                        aria-pressed={item.isSaved}
                        aria-label={
                          item.isSaved
                            ? `Remove ${item.title} from saved announcements`
                            : `Save ${item.title}`
                        }
                      >
                        <Bookmark
                          size={15}
                          fill={item.isSaved ? "currentColor" : "none"}
                        />
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </aside>
        </div>
      )}

      {reportTarget ? (
        <Modal
          title="Report Announcement"
          description={`Submit a moderation report for "${reportTarget.title}".`}
          onClose={() => {
            if (!reportBusy) setReportTarget(null);
          }}
          footer={
            <>
              <button
                type="button"
                className="ann-report-cancel"
                onClick={() => setReportTarget(null)}
                disabled={reportBusy}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="report-announcement-form"
                className="ann-report-submit"
                disabled={reportBusy}
              >
                {reportBusy ? "Submitting..." : "Submit Report"}
              </button>
            </>
          }
        >
          <form
            id="report-announcement-form"
            className="ann-report-form"
            onSubmit={handleSubmitReport}
          >
            <div className="ann-report-field">
              <label htmlFor="announcement-report-severity">Severity</label>
              <select
                id="announcement-report-severity"
                value={reportSeverity}
                onChange={(event) =>
                  setReportSeverity(event.target.value as ReportSeverity)
                }
                disabled={reportBusy}
              >
                <option value="low">Low — Minor policy or accuracy issue</option>
                <option value="medium">Medium — Concerning behavior or misleading details</option>
                <option value="high">High — Urgent safety or harassment concern</option>
              </select>
            </div>

            <div className="ann-report-field">
              <label htmlFor="announcement-report-reason">
                Reason (minimum 10 characters)
              </label>
              <textarea
                id="announcement-report-reason"
                rows={4}
                maxLength={2000}
                value={reportReason}
                onChange={(event) => setReportReason(event.target.value)}
                placeholder="Describe what seems wrong or misleading about this announcement..."
                disabled={reportBusy}
                required
              />
            </div>

            {reportError && (
              <p className="ann-report-error" role="alert">
                {reportError}
              </p>
            )}
          </form>
        </Modal>
      ) : null}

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

export default AnnouncementsPage;
