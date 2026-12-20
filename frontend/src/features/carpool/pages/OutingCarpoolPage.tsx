import { CarpoolCardSkeleton } from "../../../shared/components/ContentSkeletons";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Calendar, Car, MapPin, Plus } from "lucide-react";

import StudentSidebar from "../../student-home/components/StudentSidebar";
import "../../student-home/styles/student-home.css";
import "../../keepsakes/styles/keepsakes.css";
import Toast from "../../../shared/components/Toast";
import { getApiError, type ApiError } from "../../../shared/utils/getErrorMessage";
import { useAuth } from "../../auth/hooks/useAuth";
import { getOutingDetails } from "../../outings/services/outingService";
import type { OutingDetailResponse } from "../../outings/types/outing.types";
import { formatOutingDateRange } from "../../outings/utils/outingFormatters";
import CarpoolRideCard from "../components/CarpoolRideCard";
import RideEditorSheet from "../components/RideEditorSheet";
import { getMyCarpools, getOutingCarpoolRides } from "../services/carpoolService";
import type {
  CarpoolPagination,
  CarpoolRide,
  RideStatus,
} from "../types/carpool.types";
import {
  getEmptyFilterHeading,
  getOfferButtonPlacement,
  hasAcceptedPassengerRide,
  hasActiveOfferedRide,
} from "../utils/carpoolStatus";
import PageThemeToggle from "../../../shared/theme/PageThemeToggle";

const STATUS_TABS: Array<{ value: RideStatus | "all"; label: string }> = [
  { value: "all", label: "All rides" },
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
  { value: "cancelled", label: "Cancelled" },
];

function OutingCarpoolPage() {
  const { outingId } = useParams<{ outingId: string }>();
  const { user, isLoading: authLoading } = useAuth();
  const listTopRef = useRef<HTMLDivElement | null>(null);

  const canLoad =
    !authLoading && Boolean(user && user.role === "student" && user.emailVerified);

  const [statusFilter, setStatusFilter] = useState<RideStatus | "all">("all");
  const [page, setPage] = useState(1);
  const [reloadTick, setReloadTick] = useState(0);
  const [offerOpen, setOfferOpen] = useState(false);
  const [toast, setToast] = useState<{ label?: string; message: string } | null>(
    null,
  );

  const [outing, setOuting] = useState<OutingDetailResponse | null>(null);
  const [rides, setRides] = useState<CarpoolRide[]>([]);
  const [pagination, setPagination] = useState<CarpoolPagination | null>(null);
  const [alreadyHasOfferedRide, setAlreadyHasOfferedRide] = useState(false);
  const [alreadyAcceptedPassenger, setAlreadyAcceptedPassenger] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const loadData = useCallback(async () => {
    if (!canLoad || !outingId) return;
    setIsLoading(true);
    setError(null);
    try {
      const [outingData, ridesData, myOutingCarpools] = await Promise.all([
        getOutingDetails(outingId),
        getOutingCarpoolRides(outingId, statusFilter, page),
        getMyCarpools({ tab: "all", outingId, page: 1 }),
      ]);
      let allMyOutingRides = myOutingCarpools.rides;
      if (myOutingCarpools.pagination.totalPages > 1) {
        const extraPages = await Promise.all(
          Array.from(
            { length: myOutingCarpools.pagination.totalPages - 1 },
            (_, idx) => getMyCarpools({ tab: "all", outingId, page: idx + 2 }),
          ),
        );
        allMyOutingRides = [
          ...allMyOutingRides,
          ...extraPages.flatMap((pageData) => pageData.rides),
        ];
      }

      setOuting(outingData);
      setRides(ridesData.rides);
      setPagination(ridesData.pagination);
      setAlreadyHasOfferedRide(
        hasActiveOfferedRide(allMyOutingRides) ||
          hasActiveOfferedRide(ridesData.rides),
      );
      setAlreadyAcceptedPassenger(
        hasAcceptedPassengerRide(allMyOutingRides) ||
          hasAcceptedPassengerRide(ridesData.rides),
      );
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setIsLoading(false);
    }
  }, [canLoad, outingId, statusFilter, page]);

  useEffect(() => {
    void loadData();
  }, [loadData, reloadTick]);

  const handleStatusChange = (nextStatus: RideStatus | "all") => {
    setStatusFilter(nextStatus);
    setPage(1);
  };

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const outingOpenNotEnded = Boolean(
    outing &&
      outing.status === "open" &&
      new Date(outing.endAt).getTime() > Date.now(),
  );
  const { showHeroOfferButton, showEmptyOfferButton } = getOfferButtonPlacement({
    outingOpenNotEnded,
    alreadyHasOfferedRide,
    alreadyAcceptedPassenger,
    isLoading,
    filteredRidesCount: rides.length,
  });

  return (
    <div className="student-home-layout">
      <StudentSidebar />

      <main className="student-home-main">
        <PageThemeToggle />
        <div className="keepsake-page">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <Link
              to={outingId ? `/student/outings/${outingId}` : "/student/discover"}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontSize: 13.5,
                fontWeight: 600,
                color: "var(--ks-berry)",
              }}
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Back to Outing Details</span>
            </Link>

            <Link
              to="/student/carpools"
              className="ks-btn ks-btn--secondary ks-btn--compact"
            >
              <Car size={15} aria-hidden="true" />
              My Carpools
            </Link>
          </div>

          {isLoading && !outing ? (
            <div className="ks-categories-stack" aria-busy="true">
              <CarpoolCardSkeleton />
              <CarpoolCardSkeleton />
              <CarpoolCardSkeleton />
            </div>
          ) : error ? (
            <div className="ks-empty-card" role="alert">
              <h3>
                {error.status === 403
                  ? "Carpool is for outing members"
                  : error.status === 404
                    ? "Outing not found"
                    : "Couldn't load carpool rides"}
              </h3>
              <p>{error.message}</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                {outingId && (
                  <Link
                    to={`/student/outings/${outingId}`}
                    className="ks-btn ks-btn--secondary"
                  >
                    Back to Outing
                  </Link>
                )}
                {error.status !== 403 && error.status !== 404 && (
                  <button
                    type="button"
                    className="ks-btn ks-btn--primary"
                    onClick={() => setReloadTick((t) => t + 1)}
                  >
                    Retry
                  </button>
                )}
              </div>
            </div>
          ) : outing ? (
            <>
              {/* Plum Destination Moment Panel */}
              <section className="ks-moment-panel">
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "flex-end",
                    gap: 18,
                  }}
                >
                  <div>
                    <div
                      className="ks-journey-mark"
                      style={{ color: "var(--ks-pink)" }}
                    >
                      <span className="ks-journey-thread" aria-hidden="true">
                        <span />
                      </span>
                      <span>GOING TOGETHER · DESTINATION</span>
                    </div>
                    <h1
                      style={{
                        margin: 0,
                        fontFamily: "var(--font-display)",
                        fontSize: "clamp(28px, 3.6vw, 40px)",
                        lineHeight: 1.08,
                        color: "var(--ks-cream)",
                      }}
                    >
                      {outing.title}
                    </h1>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "8px 18px",
                        marginTop: 12,
                        fontSize: 13.5,
                        color: "rgba(255, 244, 222, 0.88)",
                      }}
                    >
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <MapPin size={14} aria-hidden="true" />
                        {outing.venue.name}
                        {outing.venue.generalArea
                          ? ` · ${outing.venue.generalArea}`
                          : ""}
                      </span>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <Calendar size={14} aria-hidden="true" />
                        {
                          formatOutingDateRange(outing.startAt, outing.endAt)
                            .dateLabel
                        }{" "}
                        ·{" "}
                        {
                          formatOutingDateRange(outing.startAt, outing.endAt)
                            .timeLabel
                        }
                      </span>
                    </div>
                  </div>

                  {showHeroOfferButton && (
                    <button
                      type="button"
                      className="ks-btn ks-btn--rose"
                      onClick={() => setOfferOpen(true)}
                    >
                      <Plus size={16} aria-hidden="true" />
                      Offer a ride
                    </button>
                  )}
                </div>
              </section>

              <div
                ref={listTopRef}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <div
                  className="ks-tabs"
                  role="tablist"
                  aria-label="Filter rides by status"
                >
                  {STATUS_TABS.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      role="tab"
                      aria-selected={statusFilter === item.value}
                      className={`ks-tab ${
                        statusFilter === item.value ? "is-active" : ""
                      }`}
                      onClick={() => handleStatusChange(item.value)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {pagination && (
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: "var(--ks-muted)",
                    }}
                  >
                    {pagination.totalItems}{" "}
                    {pagination.totalItems === 1 ? "ride" : "rides"}
                  </span>
                )}
              </div>

              {isLoading ? (
                <div className="ks-categories-stack" aria-busy="true">
                  <CarpoolCardSkeleton />
                  <CarpoolCardSkeleton />
                </div>
              ) : rides.length === 0 ? (
                <div className="ks-empty-card">
                  <h3>{getEmptyFilterHeading(statusFilter)}</h3>
                  <p>
                    {showEmptyOfferButton
                      ? "Going by car? Offer spare seats and travel together with fellow attendees."
                      : alreadyHasOfferedRide && statusFilter !== "all"
                        ? "You already have an active ride in this outing. Switch to All rides to view it."
                        : "Check back later as attendees coordinate shared rides."}
                  </p>
                  {showEmptyOfferButton && (
                    <button
                      type="button"
                      className="ks-btn ks-btn--primary"
                      onClick={() => setOfferOpen(true)}
                    >
                      <Plus size={16} aria-hidden="true" />
                      Offer a ride
                    </button>
                  )}
                </div>
              ) : (
                <div className="ks-categories-stack">
                  {rides.map((ride) => (
                    <CarpoolRideCard
                      key={ride.id}
                      ride={ride}
                      outingId={outing.id}
                      outingTitle={outing.title}
                      outingEndAt={outing.endAt}
                      outingStatus={outing.status}
                      onRefresh={loadData}
                      onToast={setToast}
                    />
                  ))}
                </div>
              )}

              {pagination && pagination.totalPages > 1 && (
                <div className="ks-pagination">
                  <span style={{ fontSize: 13, color: "var(--ks-muted)" }}>
                    Page {pagination.page} of {pagination.totalPages}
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
                    {Array.from({ length: pagination.totalPages }).map(
                      (_, idx) => {
                        const num = idx + 1;
                        return (
                          <button
                            key={num}
                            type="button"
                            className={`ks-page-dot ${
                              page === num ? "is-active" : ""
                            }`}
                            onClick={() => handlePageChange(num)}
                          >
                            {num}
                          </button>
                        );
                      },
                    )}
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
            </>
          ) : null}
        </div>
      </main>

      {offerOpen && outing && (
        <RideEditorSheet
          mode="create"
          outingId={outing.id}
          outingTitle={outing.title}
          outingEndAt={outing.endAt}
          driverName={user?.fullName ?? "You"}
          onClose={() => setOfferOpen(false)}
          onSaved={async (message) => {
            setToast({ label: "Ride created", message });
            setPage(1);
            setStatusFilter("all");
            await loadData();
          }}
        />
      )}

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

export default OutingCarpoolPage;
