import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  Car,
  Check,
  Clock,
  ExternalLink,
  MapPin,
  Pencil,
  ShieldAlert,
  UsersRound,
  X,
  XCircle,
} from "lucide-react";

import StudentSidebar from "../../student-home/components/StudentSidebar";
import "../../student-home/styles/student-home.css";
import "../styles/outing-details.css";
import "../styles/manage-outing.css";
import { useAuth } from "../../auth/hooks/useAuth";
import { Skeleton } from "../../../shared/components/Skeleton";
import { getApiError, type ApiError } from "../../../shared/utils/getErrorMessage";
import Toast from "../../../shared/components/Toast";
import ProfileAvatar from "../../../shared/components/ProfileAvatar";
import ContactConsentClasp from "../../keepsakes/components/ContactConsentClasp";
import Modal from "../../admin/components/Modal";
import {
  approveParticipation,
  cancelOuting,
  completeOuting,
  getOutingDetails,
  getParticipationRequests,
  recordAttendance,
  rejectParticipation,
  setHostParticipationContactConsent,
} from "../services/outingService";
import type {
  AttendanceStatus,
  OutingDetailResponse,
  ParticipationRequestItem,
} from "../types/outing.types";
import {
  formatAcademicYearLabel,
  formatAudienceLabel,
  formatGenderPreference,
  formatOutingBudget,
  formatOutingDateRange,
  formatOutingDateTime,
} from "../utils/outingFormatters";
import { getOutingCoverSrc, handleOutingImageError } from "../utils/outingMedia";
import PageThemeToggle from "../../../shared/theme/PageThemeToggle";

type ConfirmActionType = "complete" | "cancel" | null;

function ManageOutingPage() {
  const { outingId } = useParams<{ outingId: string }>();
  const { user, isLoading: authLoading } = useAuth();

  const canLoad =
    !authLoading && Boolean(user && user.role === "student" && user.emailVerified);

  const [reloadTick, setReloadTick] = useState(0);
  const [busyStudentKey, setBusyStudentKey] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmActionType>(null);
  const [lifecycleBusy, setLifecycleBusy] = useState(false);
  const [lifecycleError, setLifecycleError] = useState("");
  const [actionError, setActionError] = useState("");
  const [toast, setToast] = useState<{ label?: string; message: string } | null>(
    null,
  );

  const fetchKey = `${outingId ?? ""}|reload=${reloadTick}`;

  const [pageState, setPageState] = useState<{
    key: string;
    outing: OutingDetailResponse | null;
    requests: ParticipationRequestItem[];
    hasStarted: boolean;
    hasEnded: boolean;
    error: ApiError | null;
  }>({
    key: "",
    outing: null,
    requests: [],
    hasStarted: false,
    hasEnded: false,
    error: null,
  });

  useEffect(() => {
    if (!canLoad || !outingId) return;
    let cancelled = false;

    Promise.all([
      getOutingDetails(outingId),
      getParticipationRequests(outingId),
    ])
      .then(([outing, requestsRes]) => {
        if (cancelled) return;
        const now = Date.now();
        setPageState({
          key: fetchKey,
          outing,
          requests: requestsRes.requests,
          hasStarted: new Date(outing.startAt).getTime() <= now,
          hasEnded: new Date(outing.endAt).getTime() <= now,
          error: null,
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setPageState({
          key: fetchKey,
          outing: null,
          requests: [],
          hasStarted: false,
          hasEnded: false,
          error: getApiError(error),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [canLoad, outingId, fetchKey]);

  const isLoading =
    authLoading || (canLoad && Boolean(outingId) && pageState.key !== fetchKey);

  const outing = pageState.outing;
  const isHost = Boolean(
    outing && (outing.isHost ?? outing.host.id === user?.id),
  );

  const pendingRequests = pageState.requests.filter(
    (req) => req.joinStatus === "pending",
  );
  const acceptedParticipants = pageState.requests.filter(
    (req) => req.joinStatus === "accepted",
  );

  const handleDecision = async (
    request: ParticipationRequestItem,
    decision: "approve" | "reject",
  ) => {
    if (!outing || !request.studentId || busyStudentKey) return;
    setBusyStudentKey(request.studentId);
    setActionError("");

    try {
      if (decision === "approve") {
        await approveParticipation(outing.id, request.studentId);
        setToast({
          label: "Request accepted",
          message: `${request.fullName} has been accepted into the outing.`,
        });
      } else {
        await rejectParticipation(outing.id, request.studentId);
        setToast({
          label: "Request declined",
          message: `${request.fullName}'s request was declined.`,
        });
      }
      setReloadTick((tick) => tick + 1);
    } catch (error) {
      setActionError(getApiError(error).message);
    } finally {
      setBusyStudentKey(null);
    }
  };

  const handleAttendance = async (
    participant: ParticipationRequestItem,
    status: Extract<AttendanceStatus, "attended" | "no_show">,
  ) => {
    if (!outing || !participant.studentId || busyStudentKey) return;
    setBusyStudentKey(participant.studentId);
    setActionError("");

    try {
      await recordAttendance(outing.id, participant.studentId, status);
      setToast({
        label: "Attendance saved",
        message: `Marked ${participant.fullName} as ${
          status === "attended" ? "attended" : "no-show"
        }.`,
      });
      setReloadTick((tick) => tick + 1);
    } catch (error) {
      setActionError(getApiError(error).message);
    } finally {
      setBusyStudentKey(null);
    }
  };

  const handleHostConsent = async (
    participant: ParticipationRequestItem,
    consent: boolean,
  ) => {
    if (!outing || !participant.studentId || busyStudentKey) return;
    const key = `consent-${participant.studentId}`;
    setBusyStudentKey(key);
    setActionError("");

    try {
      const updated = await setHostParticipationContactConsent(
        outing.id,
        participant.studentId,
        consent,
      );
      setPageState((prev) => ({
        ...prev,
        requests: prev.requests.map((item) =>
          item.studentId === updated.studentId
            ? {
                ...item,
                studentContactConsent: updated.studentContactConsent,
                hostContactConsent: updated.hostContactConsent,
                studentContact: updated.studentContact,
              }
            : item,
        ),
      }));
      setToast({
        label: consent ? "Consent shared" : "Sharing stopped",
        message: consent
          ? `Shared your contact consent with ${participant.fullName}.`
          : `Stopped sharing contact with ${participant.fullName}.`,
      });
    } catch (error) {
      setActionError(getApiError(error).message);
    } finally {
      setBusyStudentKey(null);
    }
  };

  const handleConfirmLifecycle = async () => {
    if (!outing || !confirmAction || lifecycleBusy) return;
    setLifecycleBusy(true);
    setLifecycleError("");

    try {
      if (confirmAction === "cancel") {
        await cancelOuting(outing.id);
        setToast({
          label: "Outing cancelled",
          message: "The outing has been marked as cancelled.",
        });
      } else {
        await completeOuting(outing.id);
        setToast({
          label: "Outing completed",
          message: "The outing has been marked as completed.",
        });
      }
      setConfirmAction(null);
      setReloadTick((tick) => tick + 1);
    } catch (error) {
      setLifecycleError(getApiError(error).message);
    } finally {
      setLifecycleBusy(false);
    }
  };

  const canEdit = Boolean(
    outing && outing.status === "open" && !pageState.hasStarted,
  );
  const canCancel = Boolean(
    outing && outing.status !== "cancelled" && outing.status !== "completed",
  );
  const canReviewRequests = Boolean(
    outing && outing.status === "open" && !pageState.hasStarted,
  );
  const canRecordAttendance = Boolean(
    outing &&
      (outing.status === "open" || outing.status === "completed") &&
      pageState.hasEnded,
  );

  return (
    <div className="student-home-layout">
      <StudentSidebar />

      <main className="student-home-main">
        <PageThemeToggle />
        <div className="manage-outing-page">
          <div className="manage-breadcrumb">
            <Link to="/student/outings" className="outing-details-back">
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Back to My Outings</span>
            </Link>
          </div>

          {isLoading ? (
            <div className="manage-outing-skeleton" role="status" aria-label="Loading outing management dashboard">
              <div className="manage-outing-skeleton__hero" aria-hidden="true">
                <Skeleton width={120} height={12} radius={999} />
                <Skeleton width="48%" height={32} radius={10} />
                <Skeleton width="72%" height={12} radius={999} />
              </div>
              <div className="manage-outing-skeleton__stats" aria-hidden="true">
                <Skeleton height={92} radius={18} />
                <Skeleton height={92} radius={18} />
                <Skeleton height={92} radius={18} />
              </div>
              <div className="manage-outing-skeleton__panels" aria-hidden="true">
                <Skeleton height={210} radius={20} />
                <Skeleton height={210} radius={20} />
              </div>
            </div>
          ) : pageState.error ? (
            <div
              className="dashboard-state-box dashboard-state-box--error"
              role="alert"
            >
              <span>
                {pageState.error.status === 403
                  ? "Only the student hosting this outing can access Manage Outing."
                  : pageState.error.status === 404
                    ? "This outing could not be found."
                    : pageState.error.message}
              </span>
              <div className="manage-error-actions">
                {outingId && (
                  <Link
                    to={`/student/outings/${outingId}`}
                    className="outing-btn outing-btn--secondary"
                  >
                    View Outing Details
                  </Link>
                )}
                {pageState.error.status !== 403 && pageState.error.status !== 404 && (
                  <button
                    type="button"
                    className="dashboard-retry-button"
                    onClick={() => setReloadTick((tick) => tick + 1)}
                  >
                    Retry
                  </button>
                )}
              </div>
            </div>
          ) : outing && !isHost ? (
            <div
              className="dashboard-state-box dashboard-state-box--error"
              role="alert"
            >
              <span>
                <ShieldAlert size={16} aria-hidden="true" /> You are not the
                host of this outing and cannot manage it.
              </span>
              <Link
                to={`/student/outings/${outing.id}`}
                className="outing-btn outing-btn--secondary"
              >
                Go to Outing Details
              </Link>
            </div>
          ) : outing ? (
            <>
              {/* 1. Page Header */}
              <header className="manage-header">
                <div className="manage-header__copy">
                  <div className="manage-header__eyebrow">
                    <span className="dashboard-eyebrow">Manage Outing</span>
                    <span
                      className={`outing-details-status ${
                        outing.status !== "open" ? "is-unavailable" : ""
                      }`}
                    >
                      {outing.status}
                    </span>
                  </div>
                  <h1>{outing.title}</h1>
                </div>

                <div className="manage-header__actions">
                  <Link
                    to={`/student/outings/${outing.id}`}
                    className="outing-btn outing-btn--secondary"
                  >
                    <ExternalLink size={15} aria-hidden="true" />
                    View details
                  </Link>
                </div>
              </header>

              {/* 2. Outing Summary Card */}
              <section className="manage-card manage-summary-card">
                <div className="manage-summary-thumb">
                  <img
                    src={getOutingCoverSrc(outing.imageUrl)}
                    alt={outing.title}
                    onError={handleOutingImageError}
                  />
                </div>

                <div className="manage-summary-content">
                  <div className="manage-summary-top">
                    <span className="outing-details-tag">
                      {outing.interest.name}
                      {outing.interest.category
                        ? ` · ${outing.interest.category}`
                        : ""}
                    </span>
                    <span className="manage-summary-budget">
                      {formatOutingBudget(outing.budgetPerPerson)}
                    </span>
                  </div>

                  <dl className="manage-summary-grid">
                    <div className="manage-summary-field">
                      <dt>
                        <MapPin size={13} aria-hidden="true" />
                        Venue
                      </dt>
                      <dd>
                        {outing.venue.name}
                        {outing.venue.generalArea
                          ? ` · ${outing.venue.generalArea}`
                          : ""}
                      </dd>
                    </div>

                    <div className="manage-summary-field">
                      <dt>
                        <Calendar size={13} aria-hidden="true" />
                        Date &amp; time
                      </dt>
                      <dd>
                        {formatOutingDateRange(outing.startAt, outing.endAt).dateLabel}
                        {" · "}
                        {formatOutingDateRange(outing.startAt, outing.endAt).timeLabel}
                      </dd>
                    </div>

                    <div className="manage-summary-field">
                      <dt>
                        <UsersRound size={13} aria-hidden="true" />
                        Accepted participants
                      </dt>
                      <dd>
                        {outing.approvedParticipants} / {outing.capacity} joined (
                        {outing.availablePlaces} left)
                      </dd>
                    </div>

                    <div className="manage-summary-field">
                      <dt>
                        <Clock size={13} aria-hidden="true" />
                        Audience &amp; gender
                      </dt>
                      <dd>
                        {formatGenderPreference(outing.audienceGender)} ·{" "}
                        {formatAudienceLabel(outing.audienceGender)}
                      </dd>
                    </div>
                  </dl>
                </div>
              </section>

              {/* 3. Host Actions */}
              <section className="manage-card">
                <div className="manage-card__head">
                  <h2>Host Actions</h2>
                  <p>
                    Manage outing details, lifecycle status, and attendee requests.
                  </p>
                </div>

                <div className="manage-actions-row">
                  {canEdit ? (
                    <Link
                      to={`/student/outings/${outing.id}/edit`}
                      className="outing-btn outing-btn--secondary"
                    >
                      <Pencil size={15} aria-hidden="true" />
                      Edit Outing
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="outing-btn outing-btn--secondary"
                      disabled
                      title="Only upcoming open outings can be edited."
                    >
                      <Pencil size={15} aria-hidden="true" />
                      Edit Outing
                    </button>
                  )}



                  <button
                    type="button"
                    className="outing-btn outing-btn--danger-outline"
                    disabled={!canCancel}
                    onClick={() => {
                      setLifecycleError("");
                      setConfirmAction("cancel");
                    }}
                  >
                    <XCircle size={15} aria-hidden="true" />
                    Cancel Outing
                  </button>
                </div>

                {!canEdit && outing.status === "open" && (
                  <p className="manage-hint">
                    Editing and accepting/declining requests lock once an outing&apos;s
                    start time has arrived. You can mark the outing complete after{" "}
                    {formatOutingDateRange(outing.startAt, outing.endAt).timeLabel}.
                  </p>
                )}

                <div className="manage-carpool-notice">
                  <Car size={16} aria-hidden="true" />
                  <div style={{ flex: "1 1 240px" }}>
                    <strong>Going together · Outing Carpool</strong>
                    <span>
                      Coordinate shared rides or manage your offered carpool and
                      passenger seat requests.
                    </span>
                  </div>
                  <Link
                    to={`/student/outings/${outing.id}/carpool`}
                    className="outing-btn outing-btn--secondary manage-btn-compact"
                  >
                    Manage Carpool
                  </Link>
                </div>
              </section>

              {actionError && (
                <p className="outing-inline-error" role="alert">
                  {actionError}
                </p>
              )}

              {/* 4. Join Requests */}
              <section className="manage-card">
                <div className="manage-card__head">
                  <h2>Join Requests ({pendingRequests.length})</h2>
                  <p>
                    Approve or decline pending requests from interested students.
                  </p>
                </div>

                {pendingRequests.length === 0 ? (
                  <div className="manage-empty-box">
                    <strong>No requests yet</strong>
                    <p>Requests from interested students appear here.</p>
                  </div>
                ) : (
                  <ul className="manage-people-list">
                    {pendingRequests.map((req, index) => {
                      const isRowBusy = Boolean(
                        req.studentId && busyStudentKey === req.studentId,
                      );
                      const capacityReached = outing.availablePlaces <= 0;

                      return (
                        <li
                          className="manage-person-row"
                          key={req.studentId ?? `pending-${index}`}
                        >
                          <div className="manage-person-info">
                            <ProfileAvatar
                              name={req.fullName}
                              imageUrl={req.profilePhotoUrl}
                              className="manage-person-avatar"
                            />
                            <div className="manage-person-meta">
                              <div className="manage-person-name-row">
                                <strong>{req.fullName}</strong>
                                {req.studentId && (
                                  <Link
                                    to={`/student/profiles/${req.studentId}`}
                                    className="manage-profile-link"
                                  >
                                    View Profile
                                  </Link>
                                )}
                              </div>
                              <span>
                                {formatAcademicYearLabel(req.academicYear)}
                                {req.gender ? ` · ${req.gender}` : ""} · Requested{" "}
                                {formatOutingDateTime(req.requestedAt)}
                              </span>
                            </div>
                          </div>

                          <div className="manage-person-actions">
                            <button
                              type="button"
                              className="outing-btn outing-btn--primary manage-btn-compact"
                              disabled={
                                !req.studentId ||
                                !canReviewRequests ||
                                isRowBusy ||
                                capacityReached
                              }
                              onClick={() => handleDecision(req, "approve")}
                              title={
                                capacityReached
                                  ? "Outing capacity is full"
                                  : undefined
                              }
                            >
                              <Check size={14} aria-hidden="true" />
                              {isRowBusy ? "Working..." : "Accept"}
                            </button>

                            <button
                              type="button"
                              className="outing-btn outing-btn--danger-outline manage-btn-compact"
                              disabled={
                                !req.studentId || !canReviewRequests || isRowBusy
                              }
                              onClick={() => handleDecision(req, "reject")}
                            >
                              <X size={14} aria-hidden="true" />
                              Reject
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {/* 5. Accepted Participants & Attendance */}
              <section className="manage-card">
                <div className="manage-card__head">
                  <h2>
                    Accepted Participants ({acceptedParticipants.length} /{" "}
                    {outing.capacity})
                  </h2>
                  <p>
                    {canRecordAttendance
                      ? "Record whether accepted participants attended or did not show up."
                      : "Confirmed attendees appear here. Attendance controls unlock after the outing ends."}
                  </p>
                </div>

                {acceptedParticipants.length === 0 ? (
                  <div className="manage-empty-box">
                    <strong>No accepted participants yet</strong>
                    <p>Accepted students will appear in this list.</p>
                  </div>
                ) : (
                  <ul className="manage-people-list">
                    {acceptedParticipants.map((participant, index) => {
                      const isRowBusy = Boolean(
                        participant.studentId &&
                          busyStudentKey === participant.studentId,
                      );

                      return (
                        <li
                          className="manage-person-row"
                          key={participant.studentId ?? `accepted-${index}`}
                        >
                          <div className="manage-person-info">
                            <ProfileAvatar
                              name={participant.fullName}
                              imageUrl={participant.profilePhotoUrl}
                              className="manage-person-avatar"
                            />
                            <div className="manage-person-meta">
                              <div className="manage-person-name-row">
                                <strong>{participant.fullName}</strong>
                                {participant.studentId && (
                                  <Link
                                    to={`/student/profiles/${participant.studentId}`}
                                    className="manage-profile-link"
                                  >
                                    View Profile
                                  </Link>
                                )}
                              </div>
                              <span>
                                {formatAcademicYearLabel(participant.academicYear)}
                                {" · "}Attendance:{" "}
                                {participant.attendanceStatus === "attended"
                                  ? "Attended"
                                  : participant.attendanceStatus === "no_show"
                                    ? "No-show"
                                    : "Not recorded"}
                              </span>
                            </div>
                          </div>

                          {canRecordAttendance && participant.studentId && (
                            <div className="manage-person-actions">
                              <button
                                type="button"
                                className={`outing-btn manage-btn-compact ${
                                  participant.attendanceStatus === "attended"
                                    ? "outing-btn--success"
                                    : "outing-btn--secondary"
                                }`}
                                disabled={isRowBusy}
                                onClick={() =>
                                  handleAttendance(participant, "attended")
                                }
                              >
                                Attended
                              </button>
                              <button
                                type="button"
                                className={`outing-btn manage-btn-compact ${
                                  participant.attendanceStatus === "no_show"
                                    ? "outing-btn--danger"
                                    : "outing-btn--secondary"
                                }`}
                                disabled={isRowBusy}
                                onClick={() =>
                                  handleAttendance(participant, "no_show")
                                }
                              >
                                No-show
                              </button>
                            </div>
                          )}

                          {participant.studentId && (
                            <div className="manage-person-consent">
                              <ContactConsentClasp
                                title={`Contact exchange with ${participant.fullName}`}
                                otherLabel={participant.fullName}
                                myConsent={participant.hostContactConsent}
                                otherConsent={participant.studentContactConsent}
                                contact={participant.studentContact}
                                busy={busyStudentKey === `consent-${participant.studentId}`}
                                onSetConsent={(consent) =>
                                  handleHostConsent(participant, consent)
                                }
                                onRefresh={() =>
                                  setReloadTick((tick) => tick + 1)
                                }
                              />
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </>
          ) : null}
        </div>
      </main>

      {confirmAction && outing && (
        <Modal
          title={
            confirmAction === "cancel"
              ? "Cancel this outing?"
              : "Mark outing completed?"
          }
          onClose={() => {
            if (!lifecycleBusy) setConfirmAction(null);
          }}
          footer={
            <>
              <button
                type="button"
                className="outing-btn outing-btn--secondary"
                onClick={() => setConfirmAction(null)}
                disabled={lifecycleBusy}
              >
                Keep as is
              </button>
              <button
                type="button"
                className={`outing-btn ${
                  confirmAction === "cancel"
                    ? "outing-btn--danger"
                    : "outing-btn--success"
                }`}
                onClick={handleConfirmLifecycle}
                disabled={lifecycleBusy}
              >
                {lifecycleBusy
                  ? "Working..."
                  : confirmAction === "cancel"
                    ? "Confirm Cancellation"
                    : "Confirm Completion"}
              </button>
            </>
          }
        >
          <p style={{ margin: 0, color: "var(--text-body)", lineHeight: 1.6 }}>
            {confirmAction === "cancel"
              ? `Cancelling "${outing.title}" closes the outing permanently and stops new join requests. Existing participants will see its cancelled status.`
              : `Marking "${outing.title}" as completed finalizes the outing after its scheduled end time.`}
          </p>
          {lifecycleError && (
            <p className="outing-inline-error" role="alert">
              {lifecycleError}
            </p>
          )}
        </Modal>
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

export default ManageOutingPage;
