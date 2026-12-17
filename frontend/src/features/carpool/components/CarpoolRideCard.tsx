import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Armchair,
  ArrowUpRight,
  Ban,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Lock,
  MapPin,
  MoreVertical,
  Pencil,
  UserCheck,
  X,
} from "lucide-react";

import ContactConsentClasp from "../../keepsakes/components/ContactConsentClasp";
import ProfileAvatar from "../../../shared/components/ProfileAvatar";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { formatOutingDateTime } from "../../outings/utils/outingFormatters";
import {
  acceptCarpoolSeatRequest,
  cancelCarpoolRide,
  cancelOwnCarpoolRequest,
  closeCarpoolRide,
  getCarpoolRideRequests,
  rejectCarpoolSeatRequest,
  requestCarpoolSeat,
  setDriverCarpoolConsent,
  setPassengerCarpoolConsent,
} from "../services/carpoolService";
import type {
  CarpoolOutingContext,
  CarpoolPagination,
  CarpoolRequestItem,
  CarpoolRide,
  RideRequestStatus,
} from "../types/carpool.types";
import RideEditorSheet from "./RideEditorSheet";
import "../../keepsakes/styles/keepsakes.css";

interface CarpoolRideCardProps {
  ride: CarpoolRide;
  outingId: string;
  outingTitle: string;
  outingEndAt: string;
  outingStatus: string;
  outingContext?: CarpoolOutingContext;
  driverHasAcceptedSeatInOuting?: boolean;
  driverHasRideInOuting?: boolean;
  onRefresh: () => Promise<void> | void;
  onToast?: (toast: { label?: string; message: string }) => void;
}

const REQUEST_FILTERS: Array<{ value: RideRequestStatus | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "accepted", label: "Accepted" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
];

function CarpoolRideCard({
  ride,
  outingId,
  outingTitle,
  outingEndAt,
  outingStatus,
  outingContext,
  onRefresh,
  onToast,
}: CarpoolRideCardProps) {
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [consentBusy, setConsentBusy] = useState(false);
  const [consentError, setConsentError] = useState("");

  // Quiet driver actions menu & separate confirmations
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmMode, setConfirmMode] = useState<"close" | "cancel" | null>(null);

  // Driver request drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [requestStatusFilter, setRequestStatusFilter] = useState<
    RideRequestStatus | "all"
  >("all");
  const [requestPage, setRequestPage] = useState(1);
  const [requests, setRequests] = useState<CarpoolRequestItem[]>([]);
  const [requestsPagination, setRequestsPagination] =
    useState<CarpoolPagination | null>(null);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [requestsError, setRequestsError] = useState("");
  const [rowBusyId, setRowBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);

  const departureDateObj = new Date(ride.departureAt);
  const isFutureDeparture =
    !Number.isNaN(departureDateObj.getTime()) &&
    departureDateObj.getTime() > Date.now();
  const isPastDeparture = !isFutureDeparture;
  const outingOpenFuture =
    outingStatus === "open" && new Date(outingEndAt).getTime() > Date.now();

  const isFullCondition = ride.availableSeats === 0;
  const isMutedTicket =
    ride.rideStatus === "closed" || ride.rideStatus === "cancelled";

  const departureTimeLabel = Number.isNaN(departureDateObj.getTime())
    ? "—"
    : departureDateObj.toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      });
  const departureDateLabel = Number.isNaN(departureDateObj.getTime())
    ? "Invalid date"
    : departureDateObj.toLocaleDateString([], {
        weekday: "short",
        month: "short",
        day: "numeric",
      });

  const loadDriverRequests = useCallback(async () => {
    if (!ride.isDriver) return;
    setRequestsLoading(true);
    setRequestsError("");
    try {
      const data = await getCarpoolRideRequests(
        outingId,
        ride.id,
        requestStatusFilter,
        requestPage,
      );
      setRequests(data.requests);
      setRequestsPagination(data.pagination);
    } catch (err) {
      setRequestsError(getApiError(err).message);
    } finally {
      setRequestsLoading(false);
    }
  }, [outingId, ride.id, ride.isDriver, requestStatusFilter, requestPage]);

  useEffect(() => {
    if (drawerOpen && ride.isDriver) {
      void loadDriverRequests();
    }
  }, [drawerOpen, ride.isDriver, loadDriverRequests]);

  const handleRequestSeat = async () => {
    if (actionBusy) return;
    setActionBusy(true);
    setActionError("");
    try {
      await requestCarpoolSeat(outingId, ride.id);
      onToast?.({
        label: "Seat requested",
        message: `Your request was sent to ${ride.driver.name}.`,
      });
      await onRefresh();
    } catch (err) {
      setActionError(getApiError(err).message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancelMyRequest = async () => {
    if (actionBusy) return;
    setActionBusy(true);
    setActionError("");
    try {
      await cancelOwnCarpoolRequest(outingId, ride.id);
      onToast?.({
        label: "Request cancelled",
        message: "Your carpool seat request has been cancelled.",
      });
      await onRefresh();
    } catch (err) {
      setActionError(getApiError(err).message);
    } finally {
      setActionBusy(false);
    }
  };

  const handlePassengerConsent = async (consent: boolean) => {
    if (consentBusy) return;
    setConsentBusy(true);
    setConsentError("");
    try {
      await setPassengerCarpoolConsent(outingId, ride.id, consent);
      await onRefresh();
      onToast?.({
        label: consent ? "Consent shared" : "Sharing stopped",
        message: consent
          ? "Your contact consent has been recorded."
          : "You stopped sharing your contact on this ride.",
      });
    } catch (err) {
      setConsentError(getApiError(err).message);
    } finally {
      setConsentBusy(false);
    }
  };

  const handleCloseOrCancelRide = async (kind: "close" | "cancel") => {
    if (actionBusy) return;
    setActionBusy(true);
    setActionError("");
    try {
      if (kind === "close") {
        await closeCarpoolRide(outingId, ride.id);
        onToast?.({
          label: "Ride closed",
          message:
            "Ride closed. Pending requests were rejected and accepted passengers were kept.",
        });
      } else {
        await cancelCarpoolRide(outingId, ride.id);
        onToast?.({
          label: "Ride cancelled",
          message:
            "Ride cancelled. Active requests were cancelled and consents were cleared.",
        });
      }
      setConfirmMode(null);
      setMenuOpen(false);
      await onRefresh();
      if (drawerOpen) {
        await loadDriverRequests();
      }
    } catch (err) {
      setActionError(getApiError(err).message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleAcceptRequest = async (studentId: string, fullName: string) => {
    if (rowBusyId) return;
    setRowBusyId(studentId);
    setRequestsError("");
    try {
      await acceptCarpoolSeatRequest(outingId, ride.id, studentId);
      onToast?.({
        label: "Seat confirmed",
        message: `${fullName} moved into an available seat.`,
      });
      await Promise.all([onRefresh(), loadDriverRequests()]);
    } catch (err) {
      setRequestsError(getApiError(err).message);
    } finally {
      setRowBusyId(null);
    }
  };

  const handleRejectRequest = async (studentId: string, fullName: string) => {
    if (rowBusyId) return;
    setRowBusyId(studentId);
    setRejectingId(studentId);
    setRequestsError("");
    try {
      await rejectCarpoolSeatRequest(outingId, ride.id, studentId);
      onToast?.({
        label: "Request declined",
        message: `${fullName}'s request was declined.`,
      });
      await Promise.all([onRefresh(), loadDriverRequests()]);
    } catch (err) {
      setRequestsError(getApiError(err).message);
    } finally {
      setRejectingId(null);
      setRowBusyId(null);
    }
  };

  const handleDriverConsent = async (studentId: string, consent: boolean) => {
    if (rowBusyId) return;
    setRowBusyId(`consent-${studentId}`);
    setRequestsError("");
    try {
      await setDriverCarpoolConsent(outingId, ride.id, studentId, consent);
      await loadDriverRequests();
      onToast?.({
        label: consent ? "Consent shared" : "Sharing stopped",
        message: consent
          ? "Driver consent updated."
          : "Contact sharing stopped for this passenger.",
      });
    } catch (err) {
      setRequestsError(getApiError(err).message);
    } finally {
      setRowBusyId(null);
    }
  };

  const visualTokensCount = Math.min(ride.seatCapacity, 8);
  const canEditRide = ride.isDriver && ride.rideStatus === "open" && isFutureDeparture && outingOpenFuture;
  const canCloseRide = ride.isDriver && ride.rideStatus === "open" && isFutureDeparture;
  const canCancelRide = ride.isDriver && ride.rideStatus !== "cancelled" && isFutureDeparture;

  const canRequestSeat =
    !ride.isDriver &&
    ride.rideStatus === "open" &&
    isFutureDeparture &&
    outingOpenFuture &&
    (ride.myRequestStatus === null ||
      ride.myRequestStatus === "rejected" ||
      ride.myRequestStatus === "cancelled");

  const canCancelOwnRequest =
    !ride.isDriver &&
    isFutureDeparture &&
    (ride.myRequestStatus === "pending" || ride.myRequestStatus === "accepted");

  const showPassengerConsentSection =
    !ride.isDriver && ride.myRequestStatus === "accepted";

  return (
    <article
      className={`ks-stub ${ride.isDriver ? "ks-stub--offered" : "ks-stub--joined"} ${
        isMutedTicket ? "ks-stub--muted" : ""
      } ${isPastDeparture ? "ks-stub--past" : ""}`}
    >
      {outingContext && (
        <div className="ks-stub__context">
          <span>
            <strong>{outingContext.title}</strong> ·{" "}
            {formatOutingDateTime(outingContext.startAt)}
          </span>
          <Link
            to={`/student/outings/${outingContext.id}/carpool`}
            className="ks-stub__context-link"
          >
            Open outing carpool
            <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        </div>
      )}

      <div className="ks-stub__body">
        {/* Left Perforated Stub */}
        <div className="ks-stub__left">
          <div>
            <div className="ks-stub__time">{departureTimeLabel}</div>
            <div className="ks-stub__date">{departureDateLabel}</div>
          </div>
          <div className="ks-stub__area">
            <MapPin size={14} aria-hidden="true" style={{ color: "var(--ks-berry)", marginTop: 2, flexShrink: 0 }} />
            <span>{ride.departureArea}</span>
          </div>
        </div>

        {/* Center Route Thread + Role & Driver */}
        <div className="ks-stub__center">
          <div className="ks-stub__role-row">
            {ride.isDriver ? (
              <span className="ks-role-pill ks-role-pill--driver">
                <Car size={13} aria-hidden="true" />
                You&apos;re driving.
              </span>
            ) : ride.myRequestStatus === "accepted" ? (
              <span className="ks-role-pill ks-role-pill--passenger">
                <Armchair size={13} aria-hidden="true" />
                You&apos;re riding with {ride.driver.name}
              </span>
            ) : (
              <span className="ks-role-pill ks-role-pill--passenger">
                <Armchair size={13} aria-hidden="true" />
                Hosted ride · {ride.driver.name}
              </span>
            )}

            <span className={`ks-stamp ks-stamp--${ride.rideStatus}`}>
              {ride.rideStatus}
            </span>

            {isFullCondition && (
              <span className="ks-stamp ks-stamp--full" title="No seats currently remaining">
                FULL
              </span>
            )}

            {isPastDeparture && (
              <span className="ks-stamp ks-stamp--closed">Past</span>
            )}
          </div>

          <div
            className={`ks-route ${ride.rideStatus === "cancelled" ? "ks-route--cancelled" : ""}`}
            aria-label={`Route from ${ride.departureArea} to ${outingTitle}`}
          >
            <span className="ks-route__node" />
            <div className="ks-route__track">
              <span className="ks-route__car" aria-hidden="true">
                <Car size={12} />
              </span>
            </div>
            <span className="ks-route__node ks-route__node--end" />
          </div>

          <div className="ks-stub__driver">
            <ProfileAvatar name={ride.driver.name} className="manage-person-avatar" />
            <div>
              <strong>{ride.driver.name}</strong>
              <span style={{ display: "block", fontSize: 12, color: "var(--ks-muted)" }}>
                {ride.departureArea} → {outingTitle}
              </span>
            </div>
          </div>
        </div>

        {/* Right Seats & Actions */}
        <div className="ks-stub__right">
          <div>
            <div className="ks-seats-row" aria-label={`${ride.acceptedPassengers} of ${ride.seatCapacity} seats filled`}>
              {Array.from({ length: visualTokensCount }).map((_, idx) => {
                const filled = idx < ride.acceptedPassengers;
                return (
                  <span
                    key={idx}
                    className={`ks-seat-token ${filled ? "is-filled" : ""}`}
                    aria-hidden="true"
                    title={filled ? "Accepted seat" : "Available seat"}
                  >
                    <Armchair size={12} />
                  </span>
                );
              })}
              {ride.seatCapacity > 8 && (
                <span className="ks-seats-meta">+{ride.seatCapacity - 8}</span>
              )}
            </div>

            <div className="ks-seats-meta" style={{ marginTop: 6 }}>
              {ride.acceptedPassengers} / {ride.seatCapacity} filled ·{" "}
              {ride.availableSeats} {ride.availableSeats === 1 ? "seat" : "seats"} left
            </div>
          </div>

          <div className="ks-stub__actions">
            {ride.isDriver ? (
              <>
                <button
                  type="button"
                  className="ks-btn ks-btn--primary ks-btn--compact"
                  onClick={() => setDrawerOpen((prev) => !prev)}
                  aria-expanded={drawerOpen}
                >
                  <span>Requests</span>
                  {drawerOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>

                {(canEditRide || canCloseRide || canCancelRide) && (
                  <div style={{ position: "relative" }}>
                    <button
                      type="button"
                      className="ks-btn ks-btn--secondary ks-btn--compact"
                      onClick={() => setMenuOpen((prev) => !prev)}
                      aria-expanded={menuOpen}
                      aria-label="Ride actions"
                    >
                      <MoreVertical size={15} />
                    </button>

                    {menuOpen && (
                      <div
                        className="ks-filter-popover"
                        style={{ width: 200, zIndex: 40 }}
                      >
                        {canEditRide && (
                          <button
                            type="button"
                            className="ks-filter-option"
                            onClick={() => {
                              setMenuOpen(false);
                              setEditOpen(true);
                            }}
                          >
                            <span>Edit ride</span>
                            <Pencil size={14} aria-hidden="true" />
                          </button>
                        )}
                        {canCloseRide && (
                          <button
                            type="button"
                            className="ks-filter-option"
                            onClick={() => {
                              setMenuOpen(false);
                              setConfirmMode("close");
                            }}
                          >
                            <span>Close ride</span>
                            <Lock size={14} aria-hidden="true" />
                          </button>
                        )}
                        {canCancelRide && (
                          <button
                            type="button"
                            className="ks-filter-option"
                            style={{ color: "#8f2148" }}
                            onClick={() => {
                              setMenuOpen(false);
                              setConfirmMode("cancel");
                            }}
                          >
                            <span>Cancel ride</span>
                            <Ban size={14} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                {ride.myRequestStatus && (
                  <span
                    className={`ks-role-pill ${
                      ride.myRequestStatus === "accepted"
                        ? "ks-role-pill--passenger"
                        : "ks-role-pill--driver"
                    }`}
                  >
                    <UserCheck size={13} aria-hidden="true" />
                    Status: {ride.myRequestStatus}
                  </span>
                )}

                {canRequestSeat && (
                  <button
                    type="button"
                    className="ks-btn ks-btn--primary ks-btn--compact"
                    onClick={handleRequestSeat}
                    disabled={actionBusy}
                  >
                    {actionBusy
                      ? "Sending…"
                      : ride.myRequestStatus === "rejected" ||
                          ride.myRequestStatus === "cancelled"
                        ? "Request again"
                        : isFullCondition
                          ? "Join waitlist request"
                          : "Request seat"}
                  </button>
                )}

                {canCancelOwnRequest && (
                  <button
                    type="button"
                    className="ks-btn ks-btn--quiet-danger"
                    onClick={handleCancelMyRequest}
                    disabled={actionBusy}
                  >
                    {actionBusy
                      ? "Cancelling…"
                      : ride.myRequestStatus === "accepted"
                        ? "Leave ride"
                        : "Cancel request"}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Inline Separate Close vs Cancel Confirmations */}
      {confirmMode && (
        <div className="ks-stub__drawer">
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <div style={{ maxWidth: 560 }}>
              <strong style={{ display: "block", fontSize: 14, color: "var(--ks-deep-plum)" }}>
                {confirmMode === "close"
                  ? "Close this ride to new requests?"
                  : "Cancel this ride permanently?"}
              </strong>
              <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--ks-muted)" }}>
                {confirmMode === "close"
                  ? "Closing marks the ride closed, rejects all pending seat requests, and keeps accepted passengers. Closed rides cannot be reopened."
                  : "Cancelling permanently cancels the ride, cancels both pending and accepted seat requests, and clears contact sharing consent."}
              </p>
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="ks-btn ks-btn--secondary ks-btn--compact"
                onClick={() => setConfirmMode(null)}
                disabled={actionBusy}
              >
                Keep open
              </button>
              <button
                type="button"
                className="ks-btn ks-btn--primary ks-btn--compact"
                style={
                  confirmMode === "cancel"
                    ? { background: "#8f2148" }
                    : undefined
                }
                onClick={() => handleCloseOrCancelRide(confirmMode)}
                disabled={actionBusy}
              >
                {actionBusy
                  ? "Working…"
                  : confirmMode === "close"
                    ? "Confirm close"
                    : "Confirm cancel"}
              </button>
            </div>
          </div>
        </div>
      )}

      {actionError && (
        <div className="ks-stub__drawer">
          <div className="ks-alert" role="alert">
            {actionError}
          </div>
        </div>
      )}

      {/* Passenger Side: F07 Mutual Contact Consent Clasp */}
      {showPassengerConsentSection && (
        <div className="ks-stub__drawer">
          <ContactConsentClasp
            title="Share contact with driver"
            otherLabel={ride.driver.name}
            myConsent={ride.passengerContactConsent}
            otherConsent={ride.driverContactConsent}
            contact={ride.driverContact}
            disabled={ride.rideStatus === "cancelled"}
            disabledReason="Contact sharing is unavailable on a cancelled ride."
            busy={consentBusy}
            error={consentError}
            onSetConsent={handlePassengerConsent}
            onRefresh={onRefresh}
          />
        </div>
      )}

      {/* Driver Side: Expandable Request Polaroid Drawer */}
      {ride.isDriver && drawerOpen && (
        <div className="ks-stub__drawer">
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <strong style={{ fontFamily: "var(--font-display)", fontSize: 19, color: "var(--ks-plum)" }}>
              Passenger requests
            </strong>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {REQUEST_FILTERS.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  className={`ks-tab ${requestStatusFilter === filter.value ? "is-active" : ""}`}
                  style={{ minHeight: 34, padding: "0 12px", fontSize: 12.5 }}
                  onClick={() => {
                    setRequestStatusFilter(filter.value);
                    setRequestPage(1);
                  }}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

          {requestsLoading ? (
            <div className="ks-skeleton-ticket" style={{ height: 96 }} />
          ) : requestsError ? (
            <div className="ks-alert" role="alert">
              {requestsError}
            </div>
          ) : requests.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13.5, color: "var(--ks-muted)" }}>
              No {requestStatusFilter === "all" ? "" : requestStatusFilter} requests for this ride yet.
            </p>
          ) : (
            <div className="ks-polaroid-grid">
              {requests.map((req) => {
                const isRowBusy =
                  rowBusyId === req.studentId ||
                  rowBusyId === `consent-${req.studentId}`;
                const canAcceptPending =
                  req.requestStatus === "pending" &&
                  ride.rideStatus === "open" &&
                  isFutureDeparture &&
                  outingOpenFuture &&
                  ride.availableSeats > 0;
                const canRejectPending =
                  req.requestStatus === "pending" &&
                  ride.rideStatus === "open" &&
                  isFutureDeparture;

                return (
                  <div
                    key={req.studentId}
                    className={`ks-polaroid-card ${
                      rejectingId === req.studentId ? "is-rejecting" : ""
                    }`}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                        <ProfileAvatar name={req.fullName} className="manage-person-avatar" />
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ display: "block", fontSize: 14, color: "var(--ks-deep-plum)" }}>
                            {req.fullName}
                          </strong>
                          <span style={{ fontSize: 12, color: "var(--ks-muted)" }}>
                            Requested {formatOutingDateTime(req.requestedAt)}
                          </span>
                        </div>
                      </div>
                      <span className="ks-role-pill ks-role-pill--driver" style={{ textTransform: "capitalize" }}>
                        {req.requestStatus}
                      </span>
                    </div>

                    {req.requestStatus === "pending" && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        <button
                          type="button"
                          className="ks-btn ks-btn--primary ks-btn--compact"
                          onClick={() => handleAcceptRequest(req.studentId, req.fullName)}
                          disabled={!canAcceptPending || isRowBusy}
                          title={
                            ride.availableSeats === 0
                              ? "No seats available"
                              : undefined
                          }
                        >
                          <Check size={14} aria-hidden="true" />
                          {rowBusyId === req.studentId
                            ? "Working…"
                            : ride.availableSeats === 0
                              ? "Full"
                              : "Accept"}
                        </button>

                        <button
                          type="button"
                          className="ks-btn ks-btn--quiet-danger"
                          onClick={() => handleRejectRequest(req.studentId, req.fullName)}
                          disabled={!canRejectPending || isRowBusy}
                        >
                          <X size={14} aria-hidden="true" />
                          Reject
                        </button>
                      </div>
                    )}

                    {req.requestStatus === "accepted" && (
                      <ContactConsentClasp
                        title={`Contact exchange with ${req.fullName}`}
                        otherLabel={req.fullName}
                        myConsent={req.driverContactConsent}
                        otherConsent={req.passengerContactConsent}
                        contact={req.passengerContact}
                        disabled={ride.rideStatus === "cancelled"}
                        disabledReason="Cancelled rides cannot share contacts."
                        busy={rowBusyId === `consent-${req.studentId}`}
                        onSetConsent={(consent) =>
                          handleDriverConsent(req.studentId, consent)
                        }
                        onRefresh={loadDriverRequests}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {requestsPagination && requestsPagination.totalPages > 1 && (
            <div className="ks-pagination">
              <span style={{ fontSize: 12.5, color: "var(--ks-muted)" }}>
                Page {requestsPagination.page} of {requestsPagination.totalPages}
              </span>
              <div className="ks-pagination__pages">
                <button
                  type="button"
                  className="ks-page-dot"
                  disabled={requestPage <= 1}
                  onClick={() => setRequestPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </button>
                <button
                  type="button"
                  className="ks-page-dot"
                  disabled={requestPage >= requestsPagination.totalPages}
                  onClick={() =>
                    setRequestPage((p) =>
                      Math.min(requestsPagination.totalPages, p + 1),
                    )
                  }
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {editOpen && (
        <RideEditorSheet
          mode="edit"
          outingId={outingId}
          outingTitle={outingTitle}
          outingEndAt={outingEndAt}
          driverName={ride.driver.name}
          initialRide={ride}
          onClose={() => setEditOpen(false)}
          onSaved={async (message) => {
            onToast?.({ label: "Updated", message });
            await onRefresh();
          }}
        />
      )}
    </article>
  );
}

export default CarpoolRideCard;
