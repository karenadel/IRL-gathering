import { useEffect, useState } from "react";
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
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue";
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
    let cancelled = false;

    getAnnouncements({ sort: "most_saved", limit: 3 })
      .then((items) => {
        if (cancelled) return;
        setHottest({ key: hotFetchKey, items, error: null });
      })
      .catch((error) => {
        if (cancelled) return;
        setHottest({
          key: hotFetchKey,
          items: [],
          error: getApiError(error).message,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [canLoad, hotRetryCount, hotFetchKey]);

  useEffect(() => {
    if (!canLoad) return;
    let cancelled = false;

    getAnnouncements()
      .then((list) => {
        if (cancelled) return;
        const names = Array.from(
          new Set(list.map((item) => item.category).filter(Boolean)),
        ).sort((left, right) => left.localeCompare(right));
        setCategories(names);
      })
      .catch(() => {
        // Category chips are a convenience; the board still loads without them.
      });

    return () => {
      cancelled = true;
    };
  }, [canLoad]);

  useEffect(() => {
    if (!canLoad) return;
    let cancelled = false;

    getAnnouncements({ sort: "most_saved", limit: 3 })
      .then((items) => {
        if (cancelled) return;
        setHottest({ key: hotFetchKey, items, error: null });
      })
      .catch((error) => {
        if (cancelled) return;
        setHottest({
          key: hotFetchKey,
          items: [],
          error: getApiError(error).message,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [canLoad, hotRetryCount, hotFetchKey]);

  useEffect(() => {
    if (!canLoad) return;
    let cancelled = false;

    const request =
      view === "saved"
        ? getSavedAnnouncements()
        : getAnnouncements({
            search: querySearch || undefined,
            category: queryCategory || undefined,
          });

    request
      .then((items) => {
        if (cancelled) return;
        setBoard({ key: fetchKey, items, error: null });
      })
      .catch((error) => {
        if (cancelled) return;
        setBoard({
          key: fetchKey,
          items: [],
          error: getApiError(error).message,
        });
      });

    return () => {
      cancelled = true;
    };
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
        <div className="sp-skeleton-grid" role="status" aria-label="Loading announcements">
          <div className="sp-skeleton" />
          <div className="sp-skeleton" />
          <div className="sp-skeleton" />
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
                <p className="ann-hot-card__status">Loading top announcements…</p>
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
