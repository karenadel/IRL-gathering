import { useCallback, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Archive,
  ArrowUpDown,
  Bookmark,
  CheckCircle2,
  FileText,
  Megaphone,
  Plus,
  Search,
  SearchX,
} from "lucide-react";

import useAnnouncements from "../hooks/useAnnouncements";

import type {
  Announcement,
  AnnouncementLifecycleState,
} from "../types/announcement.types";

import OrganizerAnnouncementCard, {
  type AnnouncementPendingAction,
} from "../components/OrganizerAnnouncementCard";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import EmptyState from "../components/ui/EmptyState";
import PageHeader from "../components/ui/PageHeader";
import StatCard from "../components/ui/StatCard";

import { ErrorState } from "../../../shared/components/PageState";
import Toast from "../../../shared/components/Toast";

import "./MyAnnouncementsPage.css";

interface AnnouncementLocationState {
  notice?: string;
}

type FilterKey = "all" | "published" | "draft" | "closed";
type SortKey = "newest" | "oldest" | "title" | "ending";

const FILTER_TABS: Array<{ key: FilterKey; label: string }> = [
  { key: "all", label: "All" },
  { key: "published", label: "Published" },
  { key: "draft", label: "Draft" },
  { key: "closed", label: "Closed" },
];

const SORT_OPTIONS: Array<{ key: SortKey; label: string }> = [
  { key: "newest", label: "Newest first" },
  { key: "oldest", label: "Oldest first" },
  { key: "ending", label: "Ending soon" },
  { key: "title", label: "Title A–Z" },
];

function timestamp(value: string): number {
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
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

  const [filter, setFilter] = useState<FilterKey>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null);

  const routeNotice =
    (location.state as AnnouncementLocationState | null)?.notice ?? null;

  const dismissNotice = useCallback(() => {
    clearNotice();

    if (routeNotice) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [clearNotice, routeNotice, navigate, location.pathname]);

  const counts = useMemo(() => {
    const byState: Record<AnnouncementLifecycleState, number> = {
      draft: 0,
      published: 0,
      closed: 0,
      withdrawn: 0,
    };

    for (const announcement of announcements) {
      byState[announcement.lifecycleState] += 1;
    }

    return byState;
  }, [announcements]);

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

  const visibleAnnouncements = useMemo(() => {
    const term = query.trim().toLowerCase();

    const filtered = announcements.filter((announcement) => {
      if (filter !== "all" && announcement.lifecycleState !== filter) {
        return false;
      }

      if (!term) return true;

      return [announcement.title, announcement.category, announcement.description]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });

    return [...filtered].sort((a, b) => {
      switch (sort) {
        case "oldest":
          return timestamp(a.createdAt) - timestamp(b.createdAt);
        case "title":
          return a.title.localeCompare(b.title);
        case "ending":
          return timestamp(a.publishEndAt) - timestamp(b.publishEndAt);
        case "newest":
        default:
          return timestamp(b.createdAt) - timestamp(a.createdAt);
      }
    });
  }, [announcements, filter, query, sort]);

  const tabCounts: Record<FilterKey, number> = {
    all: totalAnnouncements,
    published: counts.published,
    draft: counts.draft,
    closed: counts.closed,
  };

  const hasActiveFilters = filter !== "all" || query.trim().length > 0;
  const isBusy = pendingAction !== null;

  function handleTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const nextIndex = (index + direction + FILTER_TABS.length) % FILTER_TABS.length;
    const next = FILTER_TABS[nextIndex];
    setFilter(next.key);
    document.getElementById(`announcement-tab-${next.key}`)?.focus();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    await remove(deleteTarget.id);
    setDeleteTarget(null);
  }

  if (isLoading) {
    return (
      <section className="announcement-page" aria-busy="true">
        <div className="org-page-skeleton" role="status" aria-label="Loading announcements">
          <div className="org-page-skeleton__head">
            <div className="org-skeleton" style={{ width: 140, height: 12 }} />
            <div className="org-skeleton" style={{ width: "min(340px, 70%)", height: 46 }} />
            <div className="org-skeleton" style={{ width: "min(460px, 86%)", height: 14 }} />
          </div>
          <div className="org-page-skeleton__stats">
            {[0, 1, 2, 3, 4].map((item) => (
              <div className="org-skeleton org-page-skeleton__stat" key={item} />
            ))}
          </div>
          <div className="org-skeleton org-page-skeleton__toolbar" />
          <div className="org-page-skeleton__grid">
            {[0, 1, 2].map((item) => (
              <div className="org-skeleton org-page-skeleton__card" key={item} />
            ))}
          </div>
        </div>
      </section>
    );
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

  const sparklineValues = [
    counts.published,
    counts.draft,
    counts.closed,
    counts.withdrawn || 1,
  ];

  return (
    <section className="announcement-page">
      <PageHeader
        eyebrow="Announcements"
        title={
          <>
            My <em>announcements</em>
          </>
        }
        description="Create, publish and monitor every offer, event and update for your organization."
        actions={
          <Link
            to="/organizer/announcements/new"
            className="org-btn org-btn--primary"
          >
            <Plus size={16} aria-hidden="true" />
            Add announcement
          </Link>
        }
      />

      {error && (
        <div className="org-error-banner" role="alert">
          {error}
        </div>
      )}

      {(notice || routeNotice) && (
        <Toast
          message={notice ?? routeNotice ?? ""}
          onDismiss={dismissNotice}
        />
      )}

      <div
        className="org-announcement-stats"
        aria-label="Announcement statistics"
      >
        <StatCard
          tone="hero"
          className="org-announcement-stats__hero"
          label="Total announcements"
          value={totalAnnouncements}
          note="Across every lifecycle state."
          icon={Megaphone}
          sparkline={sparklineValues}
        />
        <StatCard
          label="Total saves"
          value={totalSaves ?? "—"}
          note={
            totalSaves === null
              ? "Not exposed by the organizer API yet."
              : "Saves across all announcements."
          }
          icon={Bookmark}
        />
        <StatCard
          tone="success"
          label="Published"
          value={counts.published}
          note="Live for students to browse."
          icon={CheckCircle2}
        />
        <StatCard
          tone="lavender"
          label="Draft"
          value={counts.draft}
          note="Private until you publish."
          icon={FileText}
        />
        <StatCard
          tone="amber"
          label="Closed"
          value={counts.closed}
          note="Finished announcements."
          icon={Archive}
        />
      </div>

      {announcements.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No announcements yet"
          description="Share your first offer, event or update with students. You can save it as a draft and publish whenever you're ready."
          action={
            <Link
              to="/organizer/announcements/new"
              className="org-btn org-btn--primary"
            >
              <Plus size={16} aria-hidden="true" />
              Create your first announcement
            </Link>
          }
        />
      ) : (
        <>
          <div className="org-toolbar">
            <div
              className="org-tabs"
              role="tablist"
              aria-label="Filter announcements by status"
            >
              {FILTER_TABS.map((tab, index) => {
                const active = filter === tab.key;
                return (
                  <button
                    key={tab.key}
                    id={`announcement-tab-${tab.key}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls="announcement-results"
                    tabIndex={active ? 0 : -1}
                    className={`org-tab ${active ? "is-active" : ""}`}
                    onClick={() => setFilter(tab.key)}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                  >
                    {tab.label}
                    <span className="org-tab__count">{tabCounts[tab.key]}</span>
                  </button>
                );
              })}
            </div>

            <div className="org-toolbar__controls">
              <label className="org-search">
                <Search size={16} aria-hidden="true" />
                <span className="org-sr-only">Search announcements</span>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search title, category..."
                />
              </label>

              <label className="org-sort">
                <ArrowUpDown size={15} aria-hidden="true" />
                <span className="org-sr-only">Sort announcements</span>
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value as SortKey)}
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.key} value={option.key}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div id="announcement-results" role="tabpanel" aria-live="polite">
            {visibleAnnouncements.length === 0 ? (
              <EmptyState
                icon={SearchX}
                title="No matching announcements"
                description="Try a different search term or switch the status filter to see more of your announcements."
                action={
                  <button
                    type="button"
                    className="org-btn org-btn--secondary"
                    onClick={() => {
                      setFilter("all");
                      setQuery("");
                    }}
                  >
                    Clear filters
                  </button>
                }
              />
            ) : (
              <div className="org-announcement-grid">
                {visibleAnnouncements.map((announcement) => {
                  const pendingType: AnnouncementPendingAction =
                    pendingAction && pendingAction.id === announcement.id
                      ? pendingAction.action
                      : null;

                  return (
                    <OrganizerAnnouncementCard
                      key={announcement.id}
                      announcement={announcement}
                      pendingType={pendingType}
                      isBusy={isBusy}
                      onPublish={(id) => void publish(id)}
                      onClose={(id) => void close(id)}
                      onWithdraw={(id) => void withdraw(id)}
                      onDelete={(item) => setDeleteTarget(item)}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {hasActiveFilters && visibleAnnouncements.length > 0 && (
            <p className="org-results-count">
              Showing {visibleAnnouncements.length} of {totalAnnouncements}{" "}
              announcements
            </p>
          )}
        </>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this announcement?"
        description={
          deleteTarget
            ? `“${deleteTarget.title}” will be permanently deleted. This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete announcement"
        destructive
        busy={pendingAction?.action === "delete"}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </section>
  );
}

export default MyAnnouncementsPage;
