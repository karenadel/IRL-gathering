import { CarpoolCardSkeleton } from "../../../shared/components/ContentSkeletons";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronDown, Filter, X } from "lucide-react";

import StudentSidebar from "../../student-home/components/StudentSidebar";
import "../../student-home/styles/student-home.css";
import "../../keepsakes/styles/keepsakes.css";
import Toast from "../../../shared/components/Toast";
import { getApiError, type ApiError } from "../../../shared/utils/getErrorMessage";
import { useAuth } from "../../auth/hooks/useAuth";
import CarpoolRideCard from "../components/CarpoolRideCard";
import { getMyCarpools } from "../services/carpoolService";
import type {
  CarpoolPagination,
  MyCarpoolRide,
  MyCarpoolsOutingOption,
  MyCarpoolsTab,
} from "../types/carpool.types";
import PageThemeToggle from "../../../shared/theme/PageThemeToggle";

const TABS: Array<{ value: MyCarpoolsTab; label: string }> = [
  { value: "all", label: "All" },
  { value: "offered", label: "Offered" },
  { value: "joined", label: "Joined" },
];

function MyCarpoolsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const listTopRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const canLoad =
    !authLoading && Boolean(user && user.role === "student" && user.emailVerified);

  const [tab, setTab] = useState<MyCarpoolsTab>("all");
  const [selectedOutingId, setSelectedOutingId] = useState<string>("");
  const [page, setPage] = useState(1);
  const [filterOpen, setFilterOpen] = useState(false);

  const [rides, setRides] = useState<MyCarpoolRide[]>([]);
  const [outingOptions, setOutingOptions] = useState<MyCarpoolsOutingOption[]>([]);
  const [pagination, setPagination] = useState<CarpoolPagination | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [toast, setToast] = useState<{ label?: string; message: string } | null>(
    null,
  );

  const loadCarpools = useCallback(async () => {
    if (!canLoad) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getMyCarpools({
        tab,
        outingId: selectedOutingId || undefined,
        page,
      });

      // Reset selected outing automatically if it is no longer present in the tab's options.
      if (
        selectedOutingId &&
        !data.outingOptions.some((option) => option.id === selectedOutingId)
      ) {
        setSelectedOutingId("");
        setPage(1);
        return;
      }

      if (page > 1 && data.rides.length === 0 && data.pagination.totalPages > 0) {
        setPage(1);
        return;
      }

      setRides(data.rides);
      setOutingOptions(data.outingOptions);
      setPagination(data.pagination);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setIsLoading(false);
    }
  }, [canLoad, tab, selectedOutingId, page]);

  useEffect(() => {
    void loadCarpools();
  }, [loadCarpools]);

  useEffect(() => {
    if (!filterOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        setFilterOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [filterOpen]);

  const handleTabChange = (nextTab: MyCarpoolsTab) => {
    setTab(nextTab);
    setPage(1);
    setFilterOpen(false);
  };

  const handleSelectOuting = (outingId: string) => {
    setSelectedOutingId(outingId);
    setPage(1);
    setFilterOpen(false);
  };

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const selectedOutingLabel = outingOptions.find(
    (option) => option.id === selectedOutingId,
  )?.title;

  const emptyMessage = selectedOutingId
    ? "Nothing for this outing."
    : tab === "offered"
      ? "You haven't offered a ride."
      : tab === "joined"
        ? "You haven't joined a ride."
        : "No rides yet. Find an outing and look for Going together.";

  return (
    <div className="student-home-layout">
      <StudentSidebar />

      <main className="student-home-main">
        <PageThemeToggle />
        <div className="keepsake-page">
          <header className="ks-header">
            <div>
              <div className="ks-journey-mark">
                <span className="ks-journey-thread" aria-hidden="true">
                  <span />
                </span>
                <span>TRAVELING TOGETHER · SHARED RIDES</span>
              </div>
              <h1 className="ks-display-title">My Carpools</h1>
              <p className="ks-subtitle">
                Every ride you&apos;ve offered or requested across your outings, in
                one place.
              </p>
            </div>
          </header>

          <div
            ref={listTopRef}
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div className="ks-tabs" role="tablist" aria-label="My carpools tabs">
              {TABS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.value}
                  className={`ks-tab ${tab === item.value ? "is-active" : ""}`}
                  onClick={() => handleTabChange(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="ks-filter-wrap" ref={popoverRef}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button
                  type="button"
                  className="ks-btn ks-btn--secondary ks-btn--compact"
                  onClick={() => setFilterOpen((open) => !open)}
                  aria-expanded={filterOpen}
                >
                  <Filter size={14} aria-hidden="true" />
                  <span>{selectedOutingLabel || "All outings"}</span>
                  <ChevronDown size={14} aria-hidden="true" />
                </button>

                {selectedOutingId && (
                  <button
                    type="button"
                    className="ks-btn ks-btn--quiet-danger"
                    onClick={() => handleSelectOuting("")}
                    aria-label="Clear outing filter"
                  >
                    <X size={14} aria-hidden="true" />
                    Clear
                  </button>
                )}
              </div>

              {filterOpen && (
                <div
                  className="ks-filter-popover"
                  role="listbox"
                  aria-label="Filter by outing"
                >
                  <button
                    type="button"
                    className={`ks-filter-option ${
                      !selectedOutingId ? "is-active" : ""
                    }`}
                    onClick={() => handleSelectOuting("")}
                  >
                    <span>All outings</span>
                    {!selectedOutingId && <Check size={14} aria-hidden="true" />}
                  </button>

                  {outingOptions.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      className={`ks-filter-option ${
                        selectedOutingId === option.id ? "is-active" : ""
                      }`}
                      onClick={() => handleSelectOuting(option.id)}
                    >
                      <span
                        style={{
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {option.title}
                      </span>
                      {selectedOutingId === option.id && (
                        <Check size={14} aria-hidden="true" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {isLoading ? (
            <div
              className="ks-categories-stack"
              aria-busy="true"
              aria-label="Loading carpools"
            >
              <CarpoolCardSkeleton context />
              <CarpoolCardSkeleton context />
              <CarpoolCardSkeleton context />
            </div>
          ) : error ? (
            <div className="ks-empty-card" role="alert">
              <h3>Couldn&apos;t load your carpools</h3>
              <p>{error.message}</p>
              <button
                type="button"
                className="ks-btn ks-btn--primary"
                onClick={() => void loadCarpools()}
              >
                Retry
              </button>
            </div>
          ) : rides.length === 0 ? (
            <div className="ks-empty-card">
              <h3>{emptyMessage}</h3>
              <p>
                {selectedOutingId
                  ? "No rides match that outing in this tab."
                  : "Carpools live inside each outing's Going together page once you host or join."}
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                {selectedOutingId && (
                  <button
                    type="button"
                    className="ks-btn ks-btn--secondary"
                    onClick={() => handleSelectOuting("")}
                  >
                    Show all outings
                  </button>
                )}
                <Link to="/student/outings" className="ks-btn ks-btn--secondary">
                  My Outings
                </Link>
                <Link to="/student/discover" className="ks-btn ks-btn--primary">
                  Discover Outings
                </Link>
              </div>
            </div>
          ) : (
            <div className="ks-categories-stack">
              {rides.map((ride) => (
                <CarpoolRideCard
                  key={ride.id}
                  ride={ride}
                  outingId={ride.outing.id}
                  outingTitle={ride.outing.title}
                  outingEndAt={ride.outing.endAt}
                  outingStatus={ride.outing.status}
                  outingContext={ride.outing}
                  onRefresh={loadCarpools}
                  onToast={setToast}
                />
              ))}
            </div>
          )}

          {pagination && pagination.totalPages > 1 && (
            <div className="ks-pagination">
              <span style={{ fontSize: 13, color: "var(--ks-muted)" }}>
                Page {pagination.page} of {pagination.totalPages} (
                {pagination.totalItems}{" "}
                {pagination.totalItems === 1 ? "ride" : "rides"})
              </span>
              <div className="ks-pagination__pages">
                <button
                  type="button"
                  className="ks-page-dot"
                  disabled={page <= 1}
                  onClick={() => handlePageChange(page - 1)}
                >
                  Prev
                </button>
                {Array.from({ length: pagination.totalPages }).map((_, idx) => {
                  const num = idx + 1;
                  return (
                    <button
                      key={num}
                      type="button"
                      className={`ks-page-dot ${page === num ? "is-active" : ""}`}
                      onClick={() => handlePageChange(num)}
                    >
                      {num}
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="ks-page-dot"
                  disabled={page >= pagination.totalPages}
                  onClick={() => handlePageChange(page + 1)}
                >
                  Next
                </button>
              </div>
            </div>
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

export default MyCarpoolsPage;
