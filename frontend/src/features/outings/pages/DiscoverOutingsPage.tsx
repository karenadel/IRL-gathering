import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Bookmark,
  Calendar,
  MapPin,
  Search,
  SlidersHorizontal,
  UserRound,
} from "lucide-react";

import StudentSidebar from "../../student-home/components/StudentSidebar";
import "../../student-home/styles/student-home.css";
import "../styles/discover-outings.css";
import { useAuth } from "../../auth/hooks/useAuth";
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import Toast from "../../../shared/components/Toast";
import { getInterests } from "../services/interestService";
import { getVenues } from "../services/venueService";
import {
  discoverOutings,
  saveOuting,
  unsaveOuting,
} from "../services/outingService";
import type {
  AudienceGender,
  DiscoverOutingItem,
  DiscoverOutingsResponse,
  DiscoverySort,
  Interest,
  Venue,
} from "../types/outing.types";
import {
  formatAcademicYearRange,
  formatAudienceLabel,
  formatOutingBudget,
  formatOutingDateTime,
  localDateToEndIso,
  localDateToStartIso,
} from "../utils/outingFormatters";
import { getOutingCoverSrc, handleOutingImageError } from "../utils/outingMedia";

const VALID_SORTS: DiscoverySort[] = [
  "soonest",
  "latest",
  "budget_asc",
  "budget_desc",
];

function parseSort(value: string | null): DiscoverySort {
  if (value && VALID_SORTS.includes(value as DiscoverySort)) {
    return value as DiscoverySort;
  }
  return "soonest";
}

function parseAudience(value: string | null): AudienceGender | "" {
  if (value === "all" || value === "female" || value === "male") {
    return value;
  }
  return "";
}

function parsePositiveInt(value: string | null, fallback = 1): number {
  const num = Number(value);
  return Number.isInteger(num) && num >= 1 ? num : fallback;
}

function parseNonNegativeNumber(value: string | null): number | undefined {
  if (!value) return undefined;
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : undefined;
}

function DiscoverOutingsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const canLoad =
    !authLoading && Boolean(user && user.role === "student" && user.emailVerified);

  const urlSearch = searchParams.get("search") ?? "";
  const interestId = searchParams.get("interestId") ?? "";
  const category = searchParams.get("category") ?? "";
  const venueId = searchParams.get("venueId") ?? "";
  const startDate = searchParams.get("startDate") ?? "";
  const endDate = searchParams.get("endDate") ?? "";
  const minBudgetStr = searchParams.get("minBudget") ?? "";
  const maxBudgetStr = searchParams.get("maxBudget") ?? "";
  const freeOnly = searchParams.get("freeOnly") === "true";
  const audience = parseAudience(searchParams.get("audience"));
  const availableOnly = searchParams.get("availableOnly") === "true";
  const sort = parseSort(searchParams.get("sort"));
  const page = parsePositiveInt(searchParams.get("page"), 1);

  const [searchInput, setSearchInput] = useState(urlSearch);
  const debouncedSearch = useDebouncedValue(searchInput.trim(), 300);

  const [filtersOpen, setFiltersOpen] = useState(
    Boolean(
      category ||
        venueId ||
        startDate ||
        endDate ||
        minBudgetStr ||
        maxBudgetStr ||
        freeOnly ||
        audience ||
        availableOnly,
    ),
  );
  const [retryCount, setRetryCount] = useState(0);
  const [toast, setToast] = useState<{ label?: string; message: string } | null>(
    null,
  );
  const [savingOutingIds, setSavingOutingIds] = useState<Record<string, boolean>>(
    {},
  );

  // Sync URL search param changes back to input when navigating via Back/Reset.
  const lastAppliedSearchRef = useRef(urlSearch);
  useEffect(() => {
    if (urlSearch !== lastAppliedSearchRef.current) {
      lastAppliedSearchRef.current = urlSearch;
      setSearchInput(urlSearch);
    }
  }, [urlSearch]);

  // Apply debounced search input to URL search params and reset to page 1.
  useEffect(() => {
    if (debouncedSearch === urlSearch) return;
    lastAppliedSearchRef.current = debouncedSearch;

    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (debouncedSearch) {
          next.set("search", debouncedSearch);
        } else {
          next.delete("search");
        }
        next.delete("page");
        return next;
      },
      { replace: true },
    );
  }, [debouncedSearch, urlSearch, setSearchParams]);

  // Catalog data (interests & venues) for filter chips and dropdowns.
  const [interests, setInterests] = useState<Interest[]>([]);
  const [interestsError, setInterestsError] = useState("");
  const [venues, setVenues] = useState<Venue[]>([]);

  useEffect(() => {
    if (!canLoad) return;
    let cancelled = false;

    Promise.allSettled([getInterests(), getVenues()]).then(
      ([interestsRes, venuesRes]) => {
        if (cancelled) return;

        if (interestsRes.status === "fulfilled") {
          setInterests(interestsRes.value);
          setInterestsError("");
        } else {
          setInterestsError(getApiError(interestsRes.reason).message);
        }

        if (venuesRes.status === "fulfilled") {
          setVenues(venuesRes.value);
        }
      },
    );

    return () => {
      cancelled = true;
    };
  }, [canLoad]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const interest of interests) {
      const trimmed = interest.category?.trim();
      if (trimmed) set.add(trimmed);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [interests]);

  // Validate cross-field filter inputs before querying the backend.
  const minBudget = freeOnly ? undefined : parseNonNegativeNumber(minBudgetStr);
  const maxBudget = freeOnly ? undefined : parseNonNegativeNumber(maxBudgetStr);

  const dateRangeError =
    startDate && endDate && endDate < startDate
      ? "End date must be on or after start date."
      : "";

  const budgetRangeError =
    minBudget !== undefined && maxBudget !== undefined && minBudget > maxBudget
      ? "Minimum budget cannot exceed maximum budget."
      : "";

  const hasValidationError = Boolean(dateRangeError || budgetRangeError);

  const fetchKey = `${searchParams.toString()}|retry=${retryCount}`;

  const [discoverState, setDiscoverState] = useState<{
    key: string;
    outings: DiscoverOutingItem[];
    pagination: DiscoverOutingsResponse["pagination"] | null;
    error: string | null;
  }>({
    key: "",
    outings: [],
    pagination: null,
    error: null,
  });

  useEffect(() => {
    if (!canLoad || hasValidationError) return;
    let cancelled = false;

    discoverOutings({
      search: urlSearch || undefined,
      interestId: interestId || undefined,
      category: category || undefined,
      venueId: venueId || undefined,
      minBudget,
      maxBudget,
      freeOnly: freeOnly || undefined,
      audience: audience || undefined,
      availableOnly: availableOnly || undefined,
      sort,
      startDate: localDateToStartIso(startDate),
      endDate: localDateToEndIso(endDate),
      page,
    })
      .then((response) => {
        if (cancelled) return;
        setDiscoverState({
          key: fetchKey,
          outings: response.outings,
          pagination: response.pagination,
          error: null,
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setDiscoverState({
          key: fetchKey,
          outings: [],
          pagination: null,
          error: getApiError(error).message,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [
    canLoad,
    hasValidationError,
    fetchKey,
    urlSearch,
    interestId,
    category,
    venueId,
    minBudget,
    maxBudget,
    freeOnly,
    audience,
    availableOnly,
    sort,
    startDate,
    endDate,
    page,
  ]);

  const isLoading =
    authLoading ||
    (canLoad && !hasValidationError && discoverState.key !== fetchKey);

  const updateParam = (
    updates: Record<string, string | null>,
    resetPage = true,
  ) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === "") {
          next.delete(key);
        } else {
          next.set(key, value);
        }
      }
      if (resetPage) {
        next.delete("page");
      }
      return next;
    });
  };

  const activeFilterCount = [
    category,
    venueId,
    startDate,
    endDate,
    freeOnly ? "" : minBudgetStr,
    freeOnly ? "" : maxBudgetStr,
    freeOnly ? "free" : "",
    audience,
    availableOnly ? "seats" : "",
  ].filter(Boolean).length;

  const hasAnyCriteria = Boolean(
    urlSearch ||
      interestId ||
      activeFilterCount > 0 ||
      sort !== "soonest",
  );

  const handleResetAll = () => {
    lastAppliedSearchRef.current = "";
    setSearchInput("");
    setSearchParams({});
  };

  const handleToggleSave = async (outing: DiscoverOutingItem) => {
    if (savingOutingIds[outing.id]) return;

    setSavingOutingIds((prev) => ({ ...prev, [outing.id]: true }));
    const nextSaved = !outing.isSaved;

    try {
      if (outing.isSaved) {
        await unsaveOuting(outing.id);
      } else {
        await saveOuting(outing.id);
      }

      setDiscoverState((prev) => ({
        ...prev,
        outings: prev.outings.map((item) =>
          item.id === outing.id ? { ...item, isSaved: nextSaved } : item,
        ),
      }));

      setToast({
        label: nextSaved ? "Saved" : "Removed",
        message: nextSaved
          ? `"${outing.title}" added to your saved outings.`
          : `"${outing.title}" removed from saved outings.`,
      });
    } catch (error) {
      setToast({
        label: "Error",
        message: getApiError(error).message,
      });
    } finally {
      setSavingOutingIds((prev) => ({ ...prev, [outing.id]: false }));
    }
  };

  const handlePageChange = (nextPage: number) => {
    updateParam({ page: nextPage > 1 ? String(nextPage) : null }, false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const outings = discoverState.outings;
  const pagination = discoverState.pagination;

  return (
    <div className="student-home-layout">
      <StudentSidebar />

      <main className="student-home-main">
        <div className="discover-page">
          <header className="discover-header">
            <div className="discover-header__copy">
              <span className="section-eyebrow">EXPLORE CAMPUS</span>
              <h1>Discover Outings</h1>
              <p>
                Find upcoming student plans, filter by what you enjoy, and meet
                people who share your interests.
              </p>
            </div>

            <Link to="/student/outings/create" className="discover-host-button">
              + Host an outing
            </Link>
          </header>

          {/* SEARCH + SORT + FILTER TOGGLE */}
          <div className="discover-toolbar">
            <div className="discover-search">
              <Search size={18} className="discover-search__icon" aria-hidden="true" />
              <input
                type="search"
                className="discover-search__input"
                aria-label="Search outings"
                placeholder="Search by title, interest, category, or venue..."
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                maxLength={200}
              />
              {searchInput && (
                <button
                  type="button"
                  className="discover-search__clear"
                  aria-label="Clear search"
                  onClick={() => {
                    lastAppliedSearchRef.current = "";
                    setSearchInput("");
                    updateParam({ search: null });
                  }}
                >
                  ×
                </button>
              )}
            </div>

            <div className="discover-sort">
              <label htmlFor="discover-sort-select">Sort by</label>
              <select
                id="discover-sort-select"
                className="discover-select"
                value={sort}
                onChange={(event) =>
                  updateParam({
                    sort:
                      event.target.value === "soonest"
                        ? null
                        : event.target.value,
                  })
                }
              >
                <option value="soonest">Soonest upcoming</option>
                <option value="latest">Latest added</option>
                <option value="budget_asc">Lowest budget</option>
                <option value="budget_desc">Highest budget</option>
              </select>
            </div>

            <button
              type="button"
              className={`discover-filter-toggle ${filtersOpen ? "is-open" : ""}`}
              onClick={() => setFiltersOpen((open) => !open)}
              aria-expanded={filtersOpen}
            >
              <SlidersHorizontal size={16} aria-hidden="true" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="discover-filter-badge">{activeFilterCount}</span>
              )}
            </button>
          </div>

          {/* INTEREST CHIPS */}
          {interestsError ? (
            <p className="discover-validation-error" role="status">
              Couldn&apos;t load interest chips: {interestsError}
            </p>
          ) : (
            interests.length > 0 && (
              <div
                className="discover-chips-row"
                role="group"
                aria-label="Filter by interest"
              >
                <button
                  type="button"
                  className={`discover-chip ${interestId === "" ? "is-active" : ""}`}
                  onClick={() => updateParam({ interestId: null })}
                >
                  All interests
                </button>
                {interests.map((interest) => {
                  const selected = interestId === interest.id;
                  return (
                    <button
                      type="button"
                      key={interest.id}
                      className={`discover-chip ${selected ? "is-active" : ""}`}
                      onClick={() =>
                        updateParam({
                          interestId: selected ? null : interest.id,
                        })
                      }
                      aria-pressed={selected}
                    >
                      {interest.name}
                    </button>
                  );
                })}
              </div>
            )
          )}

          {/* EXPANDABLE FILTERS */}
          {filtersOpen && (
            <section
              className="discover-filters-panel"
              aria-label="Outing filters"
            >
              <div className="discover-filters-grid">
                <div className="discover-filter-field">
                  <label htmlFor="filter-category">Category</label>
                  <select
                    id="filter-category"
                    className="discover-select"
                    value={category}
                    onChange={(event) =>
                      updateParam({ category: event.target.value || null })
                    }
                  >
                    <option value="">All categories</option>
                    {categories.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="discover-filter-field">
                  <label htmlFor="filter-venue">Venue</label>
                  <select
                    id="filter-venue"
                    className="discover-select"
                    value={venueId}
                    onChange={(event) =>
                      updateParam({ venueId: event.target.value || null })
                    }
                  >
                    <option value="">All venues</option>
                    {venues.map((venue) => (
                      <option key={venue.id} value={venue.id}>
                        {venue.name}
                        {venue.generalArea ? ` (${venue.generalArea})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="discover-filter-field">
                  <label htmlFor="filter-start-date">From date</label>
                  <input
                    id="filter-start-date"
                    type="date"
                    className="discover-filter-input"
                    value={startDate}
                    onChange={(event) =>
                      updateParam({ startDate: event.target.value || null })
                    }
                  />
                </div>

                <div className="discover-filter-field">
                  <label htmlFor="filter-end-date">To date</label>
                  <input
                    id="filter-end-date"
                    type="date"
                    className="discover-filter-input"
                    value={endDate}
                    onChange={(event) =>
                      updateParam({ endDate: event.target.value || null })
                    }
                  />
                </div>

                <div className="discover-filter-field">
                  <label htmlFor="filter-min-budget">Min budget (EGP)</label>
                  <input
                    id="filter-min-budget"
                    type="number"
                    min={0}
                    step="1"
                    placeholder="0"
                    disabled={freeOnly}
                    className="discover-filter-input"
                    value={freeOnly ? "" : minBudgetStr}
                    onChange={(event) =>
                      updateParam({ minBudget: event.target.value || null })
                    }
                  />
                </div>

                <div className="discover-filter-field">
                  <label htmlFor="filter-max-budget">Max budget (EGP)</label>
                  <input
                    id="filter-max-budget"
                    type="number"
                    min={0}
                    step="1"
                    placeholder="Any"
                    disabled={freeOnly}
                    className="discover-filter-input"
                    value={freeOnly ? "" : maxBudgetStr}
                    onChange={(event) =>
                      updateParam({ maxBudget: event.target.value || null })
                    }
                  />
                </div>

                <div className="discover-filter-field">
                  <label htmlFor="filter-audience">Audience</label>
                  <select
                    id="filter-audience"
                    className="discover-select"
                    value={audience}
                    onChange={(event) =>
                      updateParam({ audience: event.target.value || null })
                    }
                  >
                    <option value="">All eligible</option>
                    <option value="all">Open to all students</option>
                    <option value="female">Women only</option>
                    <option value="male">Men only</option>
                  </select>
                </div>
              </div>

              {(dateRangeError || budgetRangeError) && (
                <p className="discover-validation-error" role="alert">
                  {dateRangeError || budgetRangeError}
                </p>
              )}

              <div className="discover-filters-footer">
                <div className="discover-toggles">
                  <label className="discover-checkbox">
                    <input
                      type="checkbox"
                      checked={freeOnly}
                      onChange={(event) =>
                        updateParam({
                          freeOnly: event.target.checked ? "true" : null,
                          ...(event.target.checked
                            ? { minBudget: null, maxBudget: null }
                            : {}),
                        })
                      }
                    />
                    <span>Free outings only</span>
                  </label>

                  <label className="discover-checkbox">
                    <input
                      type="checkbox"
                      checked={availableOnly}
                      onChange={(event) =>
                        updateParam({
                          availableOnly: event.target.checked ? "true" : null,
                        })
                      }
                    />
                    <span>Available seats only</span>
                  </label>

                  <span className="discover-upcoming-pill">
                    Open upcoming outings
                  </span>
                </div>

                <button
                  type="button"
                  className="discover-reset-button"
                  onClick={handleResetAll}
                  disabled={!hasAnyCriteria}
                >
                  Reset all filters
                </button>
              </div>
            </section>
          )}

          {/* RESULTS HEADER */}
          <div className="discover-results-bar">
            <span className="discover-results-count">
              {isLoading
                ? "Searching outings..."
                : pagination
                  ? `${pagination.total} ${pagination.total === 1 ? "outing" : "outings"} found`
                  : "Explore upcoming outings"}
            </span>

            {hasAnyCriteria && !filtersOpen && (
              <button
                type="button"
                className="discover-reset-button"
                onClick={handleResetAll}
              >
                Reset all filters
              </button>
            )}
          </div>

          {/* CONTENT STATES */}
          {isLoading ? (
            <div className="dashboard-state-box" role="status">
              <span>Loading upcoming outings...</span>
            </div>
          ) : hasValidationError ? (
            <div className="dashboard-state-box dashboard-state-box--error" role="alert">
              <span>{dateRangeError || budgetRangeError}</span>
              <button
                type="button"
                className="dashboard-retry-button"
                onClick={handleResetAll}
              >
                Reset filters
              </button>
            </div>
          ) : discoverState.error ? (
            <div className="dashboard-state-box dashboard-state-box--error" role="alert">
              <span>{discoverState.error}</span>
              <button
                type="button"
                className="dashboard-retry-button"
                onClick={() => setRetryCount((count) => count + 1)}
              >
                Retry
              </button>
            </div>
          ) : outings.length === 0 ? (
            <div className="discover-empty-state">
              <h2>No matching outings found</h2>
              <p>
                {hasAnyCriteria
                  ? "Try clearing some filters or searching with different keywords."
                  : "There are no open upcoming outings matching your profile right now."}
              </p>
              {hasAnyCriteria ? (
                <button
                  type="button"
                  className="discover-host-button"
                  onClick={handleResetAll}
                >
                  Reset all filters
                </button>
              ) : (
                <Link to="/student/outings/create" className="discover-host-button">
                  + Host the first outing
                </Link>
              )}
            </div>
          ) : (
            <>
              <div className="discover-grid">
                {outings.map((outing) => {
                  const isFull = outing.availablePlaces <= 0;
                  const isSaving = Boolean(savingOutingIds[outing.id]);
                  const hasYearLimit =
                    outing.minAcademicYear !== null &&
                    outing.maxAcademicYear !== null;
                  const detailPath = `/student/outings/${outing.id}`;
                  const linkState = { fromDiscover: location.search };

                  return (
                    <article
                      className="discover-card discover-card--clickable"
                      key={outing.id}
                      onClick={(event) => {
                        const target = event.target as HTMLElement;
                        if (target.closest("a, button")) return;
                        navigate(detailPath, { state: linkState });
                      }}
                    >
                      <div className="discover-card__cover">
                        <Link
                          to={detailPath}
                          state={linkState}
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
                          {outing.interest.category
                            ? ` · ${outing.interest.category}`
                            : ""}
                        </span>

                        <button
                          type="button"
                          className={`discover-save-button ${
                            outing.isSaved ? "is-saved" : ""
                          }`}
                          onClick={() => handleToggleSave(outing)}
                          disabled={isSaving}
                          aria-pressed={outing.isSaved}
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
                      </div>

                      <div className="discover-card__body">
                        <div className="discover-card__badges">
                          <span className="discover-card__pill">
                            {formatAudienceLabel(outing.audienceGender)}
                          </span>
                          {hasYearLimit && (
                            <span className="discover-card__pill discover-card__pill--muted">
                              {formatAcademicYearRange(
                                outing.minAcademicYear,
                                outing.maxAcademicYear,
                              )}
                            </span>
                          )}
                        </div>

                        <h2 className="discover-card__title">
                          <Link
                            to={detailPath}
                            state={linkState}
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
                            <span>
                              {outing.venue.name}
                              {outing.venue.generalArea
                                ? ` · ${outing.venue.generalArea}`
                                : ""}
                            </span>
                          </div>

                          <div className="discover-card__meta-row">
                            <UserRound size={14} aria-hidden="true" />
                            <span>Hosted by {outing.host.name}</span>
                          </div>
                        </div>

                        <div className="discover-card__footer">
                          <div className="discover-card__pricing">
                            <strong>
                              {formatOutingBudget(outing.budgetPerPerson)}
                            </strong>
                            <span className={isFull ? "is-full" : undefined}>
                              {isFull
                                ? "Outing full"
                                : `${outing.availablePlaces} ${
                                    outing.availablePlaces === 1 ? "seat" : "seats"
                                  } left`}
                            </span>
                          </div>

                          <Link
                            to={detailPath}
                            state={linkState}
                            className="discover-details-link"
                          >
                            View Outing →
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {pagination && pagination.totalPages > 1 && (
                <nav
                  className="discover-pagination"
                  aria-label="Outings pagination"
                >
                  <button
                    type="button"
                    className="discover-page-button"
                    disabled={page <= 1}
                    onClick={() => handlePageChange(page - 1)}
                  >
                    ← Previous
                  </button>

                  <span className="discover-page-info">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>

                  <button
                    type="button"
                    className="discover-page-button"
                    disabled={page >= pagination.totalPages}
                    onClick={() => handlePageChange(page + 1)}
                  >
                    Next →
                  </button>
                </nav>
              )}
            </>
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

export default DiscoverOutingsPage;
