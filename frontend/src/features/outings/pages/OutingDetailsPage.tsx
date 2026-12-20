import { useState, useEffect, type FormEvent } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flag,
  MapPin,
  Settings,
  ShieldCheck,
  UsersRound,
  Wallet,
} from "lucide-react";

import StudentSidebar from "../../student-home/components/StudentSidebar";
import "../../student-home/styles/student-home.css";
import "../styles/outing-details.css";
import { useAuth } from "../../auth/hooks/useAuth";
import { Skeleton, SkeletonText } from "../../../shared/components/Skeleton";
import { getApiError, type ApiError } from "../../../shared/utils/getErrorMessage";
import Toast from "../../../shared/components/Toast";
import ProfileAvatar from "../../../shared/components/ProfileAvatar";
import ContactConsentClasp from "../../keepsakes/components/ContactConsentClasp";
import Modal from "../../admin/components/Modal";
import "../../admin/components/admin-ui.css";
import {
  completeOuting,
  getOutingDetails,
  getOwnOutingParticipation,
  reportOuting,
  requestJoinOuting,
  saveOuting,
  setStudentParticipationContactConsent,
  unsaveOuting,
  withdrawOutingParticipation,
} from "../services/outingService";
import type {
  OutingDetailResponse,
  OwnParticipationResponse,
} from "../types/outing.types";
import {
  formatAcademicYearRange,
  formatAudienceLabel,
  formatGenderPreference,
  formatOutingBudget,
  formatOutingDateRange,
} from "../utils/outingFormatters";
import { getOutingCoverSrc, handleOutingImageError } from "../utils/outingMedia";
import OutingMemoriesSection from "../../memories/components/OutingMemoriesSection";
import OutingReviews from "../components/OutingReviews";

import ReminderButton from "../components/ReminderButton";
import PageThemeToggle from "../../../shared/theme/PageThemeToggle";
import { ContactConsentSkeleton } from "../../../shared/components/ContentSkeletons";
interface DetailsLocationState {
  fromDiscover?: string;
}

type ReportSeverity = "low" | "medium" | "high";

function OutingDetailsPage() {
  const { outingId } = useParams<{ outingId: string }>();
  const location = useLocation();
  const { user, isLoading: authLoading } = useAuth();

  const state = location.state as DetailsLocationState | null;
  const backPath = `/student/discover${state?.fromDiscover ?? ""}`;

  const canLoad =
    !authLoading && Boolean(user && user.role === "student" && user.emailVerified);

  const [completeOpen, setCompleteOpen] = useState(false);
  const [memoryPromptOutingId, setMemoryPromptOutingId] = useState<string | null>(null);
  const [completeBusy, setCompleteBusy] = useState(false);
  const [completeError, setCompleteError] = useState("");
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(timer); }, []);
  const [retryCount, setRetryCount] = useState(0);
  const [actionBusy, setActionBusy] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [ownParticipation, setOwnParticipation] =
    useState<OwnParticipationResponse | null>(null);
  const [participationLoading, setParticipationLoading] = useState(false);
  const [participationError, setParticipationError] = useState("");
  const [consentBusy, setConsentBusy] = useState(false);
  const [consentError, setConsentError] = useState("");
  const [toast, setToast] = useState<{ label?: string; message: string } | null>(
    null,
  );

  // Report modal state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportSeverity, setReportSeverity] = useState<ReportSeverity>("medium");
  const [reportReason, setReportReason] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const [reportError, setReportError] = useState("");

  const fetchKey = `${outingId ?? ""}|retry=${retryCount}`;

  const [detailState, setDetailState] = useState<{
    key: string;
    outing: OutingDetailResponse | null;
    hasStarted: boolean;
    error: ApiError | null;
  }>({
    key: "",
    outing: null,
    hasStarted: false,
    error: null,
  });

  useEffect(() => {
    if (!canLoad || !outingId) return;
    let cancelled = false;

    getOutingDetails(outingId)
      .then((outing) => {
        if (cancelled) return;
        setDetailState({
          key: fetchKey,
          outing,
          hasStarted: new Date(outing.startAt).getTime() <= Date.now(),
          error: null,
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setDetailState({
          key: fetchKey,
          outing: null,
          hasStarted: false,
          error: getApiError(error),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [canLoad, outingId, fetchKey]);

  const isLoading =
    authLoading || (canLoad && Boolean(outingId) && detailState.key !== fetchKey);

  const outing = detailState.outing;
  const isHost = Boolean(
    outing && (outing.isHost ?? outing.host.id === user?.id),
  );

  const loadOwnParticipation = async (targetOutingId: string) => {
    setParticipationLoading(true);
    setParticipationError("");
    try {
      const data = await getOwnOutingParticipation(targetOutingId);
      setOwnParticipation(data);
    } catch (error) {
      setParticipationError(getApiError(error).message);
    } finally {
      setParticipationLoading(false);
    }
  };

  useEffect(() => {
    if (!canLoad || !outing || isHost || outing.myJoinStatus !== "accepted") {
      setOwnParticipation(null);
      setParticipationError("");
      setConsentError("");
      return;
    }

    let cancelled = false;
    setParticipationLoading(true);
    setParticipationError("");

    getOwnOutingParticipation(outing.id)
      .then((data) => {
        if (!cancelled) {
          setOwnParticipation(data);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setParticipationError(getApiError(error).message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setParticipationLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [canLoad, outing, isHost]);

  const handleStudentConsent = async (consent: boolean) => {
    if (!outing || consentBusy) return;
    setConsentBusy(true);
    setConsentError("");

    try {
      const updated = await setStudentParticipationContactConsent(
        outing.id,
        consent,
      );
      setOwnParticipation((prev) =>
        prev
          ? {
              ...prev,
              studentContactConsent: updated.studentContactConsent,
              hostContactConsent: updated.hostContactConsent,
              hostContact: updated.hostContact,
            }
          : null,
      );
      setToast({
        label: consent ? "Consent shared" : "Sharing stopped",
        message: consent
          ? "Your outing contact consent has been updated."
          : "You stopped sharing your contact with the host.",
      });
    } catch (error) {
      setConsentError(getApiError(error).message);
    } finally {
      setConsentBusy(false);
    }
  };

  const handleToggleSave = async () => {
    if (!outing || saveBusy || outing.status === "cancelled") return;
    setSaveBusy(true);
    setActionError("");
    const nextSaved = !outing.isSaved;

    try {
      if (outing.isSaved) {
        await unsaveOuting(outing.id);
      } else {
        await saveOuting(outing.id);
      }

      setDetailState((prev) => ({
        ...prev,
        outing: prev.outing ? { ...prev.outing, isSaved: nextSaved, reminderEnabled: nextSaved ? prev.outing.reminderEnabled : false } : null,
      }));
      setToast({
        label: nextSaved ? "Saved" : "Removed",
        message: nextSaved
          ? "Added to your saved outings."
          : "Removed from your saved outings.",
      });
    } catch (error) {
      setActionError(getApiError(error).message);
    } finally {
      setSaveBusy(false);
    }
  };

  const handleRequestJoin = async () => {
    if (!outing || actionBusy) return;
    setActionBusy(true);
    setActionError("");

    try {
      const response = await requestJoinOuting(outing.id);
      setDetailState((prev) => ({
        ...prev,
        outing: prev.outing
          ? { ...prev.outing, myJoinStatus: response.joinStatus }
          : null,
      }));
      setToast({
        label: "Request sent",
        message: "Your request to join has been sent to the host.",
      });
    } catch (error) {
      setActionError(getApiError(error).message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleWithdraw = async () => {
    if (!outing || actionBusy) return;
    setActionBusy(true);
    setActionError("");

    try {
      await withdrawOutingParticipation(outing.id);
      const refreshed = await getOutingDetails(outing.id);
      setDetailState({
        key: fetchKey,
        outing: refreshed,
        hasStarted: new Date(refreshed.startAt).getTime() <= Date.now(),
        error: null,
      });
      setToast({
        label: "Updated",
        message: "Your participation has been withdrawn.",
      });
    } catch (error) {
      setActionError(getApiError(error).message);
    } finally {
      setActionBusy(false);
    }
  };

  const handleOpenReport = () => {
    setReportSeverity("medium");
    setReportReason("");
    setReportError("");
    setReportOpen(true);
  };

  const handleSubmitReport = async (event: FormEvent) => {
    event.preventDefault();
    if (!outing || reportBusy) return;

    const trimmedReason = reportReason.trim();
    if (trimmedReason.length < 10) {
      setReportError("Please provide at least 10 characters explaining the issue.");
      return;
    }

    const numericId = Number(outing.id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      setReportError("Unable to identify this outing for reporting.");
      return;
    }

    setReportBusy(true);
    setReportError("");

    try {
      await reportOuting({
        targetType: "outing",
        targetId: numericId,
        severity: reportSeverity,
        reason: trimmedReason,
      });
      setReportOpen(false);
      setToast({
        label: "Report submitted",
        message: "Thank you. Moderators have received your outing report.",
      });
    } catch (error) {
      setReportError(getApiError(error).message);
    } finally {
      setReportBusy(false);
    }
  };

  async function handleComplete() {
    if (!outing || completeBusy) return;
    setCompleteBusy(true); setCompleteError("");
    try {
      await completeOuting(outing.id);
      setCompleteOpen(false); setRetryCount(x => x + 1);
      setToast({ label: "Outing completed", message: "Your outing has been marked as completed." });
    } catch (e) { setCompleteError(getApiError(e).message); }
    finally { setCompleteBusy(false); }
  }
  const renderActionSection = (item: OutingDetailResponse) => {
    const hasStarted = detailState.hasStarted;
    const isFull = item.availablePlaces <= 0;

    if (isHost) {
      return (
        <section className="outing-details-section">
          <div className="outing-details-action-box outing-details-action-box--host">
            <div className="outing-details-action-copy">
              <strong>You are hosting this outing.</strong>
              <p>
                Review incoming join requests, update details, record attendance,
                or complete your outing here after its end time.
              </p>
            </div>
            <div className="outing-host-actions">
            {item.status === "open" && <button type="button" className="outing-btn outing-btn--primary" disabled={new Date(item.endAt).getTime() > now} title={new Date(item.endAt).getTime() > now ? "Available after the outing ends" : "Mark outing as completed"} onClick={() => { setCompleteError(""); setCompleteOpen(true); }}><CheckCircle2 size={16} />Complete outing</button>}
            <Link
              to={`/student/outings/${item.id}/manage`}
              className="outing-btn outing-btn--primary"
            >
              <Settings size={16} aria-hidden="true" />
              Manage Outing
            </Link>
            </div>
          </div>
        </section>
      );
    }

    if (item.status === "cancelled") {
      return (
        <section className="outing-details-section">
          <h2 className="outing-details-section__title">Your place</h2>
          <div className="outing-details-action-box">
            <div className="outing-details-action-copy">
              <strong>This outing has been cancelled</strong>
              <p>Joining is no longer available.</p>
            </div>
          </div>
        </section>
      );
    }

    if (item.status !== "open") {
      return (
        <section className="outing-details-section">
          <h2 className="outing-details-section__title">Your place</h2>
          <div className="outing-details-action-box">
            <div className="outing-details-action-copy">
              <strong>Outing is {item.status}</strong>
              <p>This outing is no longer accepting new join requests.</p>
            </div>
          </div>
        </section>
      );
    }

    if (hasStarted) {
      return (
        <section className="outing-details-section">
          <h2 className="outing-details-section__title">Your place</h2>
          <div className="outing-details-action-box">
            <div className="outing-details-action-copy">
              <strong>This outing has already started</strong>
              <p>New join requests are closed after the scheduled start time.</p>
            </div>
          </div>
        </section>
      );
    }

    if (item.myJoinStatus === "accepted") {
      return (
        <section className="outing-details-section">
          <h2 className="outing-details-section__title">Your place</h2>
          <div className="outing-details-action-box outing-details-action-box--accepted">
            <div className="outing-details-action-copy">
              <strong>
                <CheckCircle2 size={16} aria-hidden="true" />
                You&apos;re going! Request accepted
              </strong>
              <p>Exact venue details and the full participant list are unlocked.</p>
            </div>
            <button
              type="button"
              className="outing-btn outing-btn--danger-outline"
              onClick={handleWithdraw}
              disabled={actionBusy}
            >
              {actionBusy ? "Leaving..." : "Leave outing"}
            </button>
          </div>
        </section>
      );
    }

    if (item.myJoinStatus === "pending") {
      return (
        <section className="outing-details-section">
          <h2 className="outing-details-section__title">Your place</h2>
          <div className="outing-details-action-box">
            <div className="outing-details-action-copy">
              <strong>Join request pending</strong>
              <p>
                Waiting for {item.host.name} to review your request. Venue address
                unlocks once accepted.
              </p>
            </div>
            <button
              type="button"
              className="outing-btn outing-btn--secondary"
              onClick={handleWithdraw}
              disabled={actionBusy}
            >
              {actionBusy ? "Withdrawing..." : "Withdraw request"}
            </button>
          </div>
        </section>
      );
    }

    if (isFull) {
      return (
        <section className="outing-details-section">
          <h2 className="outing-details-section__title">Your place</h2>
          <div className="outing-details-action-box">
            <div className="outing-details-action-copy">
              <strong>This outing is full</strong>
              <p>All {item.capacity} seats have already been filled.</p>
            </div>
            <button type="button" className="outing-btn outing-btn--primary" disabled>
              Outing full
            </button>
          </div>
        </section>
      );
    }

    return (
      <section className="outing-details-section">
        <h2 className="outing-details-section__title">Your place</h2>
        <div className="outing-details-action-box">
          <div className="outing-details-action-copy">
            <strong>
              {item.myJoinStatus === "rejected"
                ? "Your previous request was declined"
                : "Want to join this outing?"}
            </strong>
            <p>
              Send a join request to {item.host.name}. You&apos;ll unlock the exact
              venue address once accepted.
            </p>
          </div>
          <button
            type="button"
            className="outing-btn outing-btn--primary"
            onClick={handleRequestJoin}
            disabled={actionBusy}
          >
            {actionBusy
              ? "Sending..."
              : item.myJoinStatus === "rejected"
                ? "Request to join again"
                : "Request to join"}
          </button>
        </div>
      </section>
    );
  };

  return (
    <div className="student-home-layout">
      <StudentSidebar />

      <main className="student-home-main">
        <PageThemeToggle />
        <div className="outing-details-page">
          <Link to={backPath} className="outing-details-back">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Back to Discover</span>
          </Link>

          {isLoading ? (
            <div className="outing-details-skeleton" role="status" aria-label="Loading outing details">
              <Skeleton height={260} radius={22} />
              <div className="outing-details-skeleton__body" aria-hidden="true">
                <div className="outing-details-skeleton__tags">
                  <Skeleton width={110} height={24} radius={999} />
                  <Skeleton width={72} height={24} radius={999} />
                </div>
                <Skeleton width="62%" height={34} radius={10} />
                <SkeletonText lines={3} />
                <div className="outing-details-skeleton__grid">
                  <Skeleton height={68} radius={14} />
                  <Skeleton height={68} radius={14} />
                  <Skeleton height={68} radius={14} />
                  <Skeleton height={68} radius={14} />
                  <Skeleton height={68} radius={14} />
                  <Skeleton height={68} radius={14} />
                </div>
              </div>
            </div>
          ) : detailState.error ? (
            <div
              className="dashboard-state-box dashboard-state-box--error"
              role="alert"
            >
              <span>
                {detailState.error.status === 404
                  ? "This outing could not be found, has been removed, or is restricted for your account."
                  : detailState.error.message}
              </span>
              {detailState.error.status !== 404 && (
                <button
                  type="button"
                  className="dashboard-retry-button"
                  onClick={() => setRetryCount((count) => count + 1)}
                >
                  Retry
                </button>
              )}
            </div>
          ) : outing ? (
            <article className="outing-details-card">
              {/* A. Cover + Title + Save */}
              <div className="outing-details-cover">
                <img
                  src={getOutingCoverSrc(outing.imageUrl)}
                  alt={outing.title}
                  onError={handleOutingImageError}
                />
              </div>

              <div className="outing-details-body">
                <header className="outing-details-top">
                  <div className="outing-details-title-group">
                    <div className="outing-details-tags">
                      <span className="outing-details-tag">
                        {outing.interest.name}
                        {outing.interest.category
                          ? ` · ${outing.interest.category}`
                          : ""}
                      </span>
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

                  <div className="outing-details-top-actions">
                    {outing.status === "open" && <ReminderButton outing={outing} onChanged={(isSaved, reminderEnabled) => setDetailState(old => ({ ...old, outing: old.outing ? { ...old.outing, isSaved, reminderEnabled } : null }))} />}
                    <button
                      type="button"
                      className={`outing-details-save-btn ${
                        outing.isSaved ? "is-saved" : ""
                      }`}
                      onClick={handleToggleSave}
                      disabled={saveBusy || outing.status === "cancelled"}
                      aria-pressed={outing.isSaved}
                    >
                      <Bookmark
                        size={16}
                        fill={outing.isSaved ? "currentColor" : "none"}
                      />
                      <span>
                        {outing.isSaved ? "Saved" : "Save Outing"}
                      </span>
                    </button>
                  </div>
                </header>

                {/* B. About the outing */}
                <section className="outing-details-section">
                  <h2 className="outing-details-section__title">
                    About this outing
                  </h2>
                  {outing.description.trim() ? (
                    <p className="outing-details-description">
                      {outing.description}
                    </p>
                  ) : (
                    <p className="outing-details-empty">
                      No additional description provided for this outing yet.
                    </p>
                  )}
                </section>

                {/* C. Unified Main Outing Information Card */}
                <section className="outing-details-section">
                  <h2 className="outing-details-section__title">
                    Outing information
                  </h2>

                  <div className="outing-info-panel">
                    <dl className="outing-info-grid">
                      <div className="outing-info-item">
                        <dt className="outing-info-item__label">
                          <Calendar size={14} aria-hidden="true" />
                          Date
                        </dt>
                        <dd className="outing-info-item__value">
                          {formatOutingDateRange(outing.startAt, outing.endAt).dateLabel}
                        </dd>
                      </div>

                      <div className="outing-info-item">
                        <dt className="outing-info-item__label">
                          <Clock size={14} aria-hidden="true" />
                          Start &amp; end time
                        </dt>
                        <dd className="outing-info-item__value">
                          {formatOutingDateRange(outing.startAt, outing.endAt).timeLabel}
                        </dd>
                      </div>

                      <div className="outing-info-item">
                        <dt className="outing-info-item__label">
                          <MapPin size={14} aria-hidden="true" />
                          Venue
                        </dt>
                        <dd className="outing-info-item__value">
                          {outing.venue.name}
                          {outing.venue.generalArea && (
                            <span className="outing-info-item__sub">
                              {outing.venue.generalArea}
                            </span>
                          )}
                        </dd>
                      </div>

                      <div className="outing-info-item">
                        <dt className="outing-info-item__label">
                          <MapPin size={14} aria-hidden="true" />
                          Venue location
                        </dt>
                        <dd className="outing-info-item__value">
                          {outing.venue.address ? (
                            <>
                              <span>{outing.venue.address}</span>
                              {outing.venue.locationLink && (
                                <a
                                  href={outing.venue.locationLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="outing-details-map-link"
                                >
                                  Open map{" "}
                                  <ExternalLink size={12} aria-hidden="true" />
                                </a>
                              )}
                            </>
                          ) : (
                            <span className="outing-info-item__sub">
                              Exact address unlocks once your request is accepted.
                            </span>
                          )}
                        </dd>
                      </div>

                      <div className="outing-info-item">
                        <dt className="outing-info-item__label">
                          <Wallet size={14} aria-hidden="true" />
                          Budget
                        </dt>
                        <dd className="outing-info-item__value">
                          {formatOutingBudget(outing.budgetPerPerson)}
                          <span className="outing-info-item__sub">
                            {outing.budgetPerPerson === null ||
                            Number(outing.budgetPerPerson) <= 0
                              ? "No cost expected"
                              : "Estimated per person"}
                          </span>
                        </dd>
                      </div>

                      <div className="outing-info-item">
                        <dt className="outing-info-item__label">
                          <UsersRound size={14} aria-hidden="true" />
                          Capacity &amp; seats
                        </dt>
                        <dd className="outing-info-item__value">
                          {outing.approvedParticipants} / {outing.capacity} joined
                          <span className="outing-info-item__sub">
                            {outing.availablePlaces <= 0
                              ? "Outing full (0 seats remaining)"
                              : `${outing.availablePlaces} ${
                                  outing.availablePlaces === 1 ? "seat" : "seats"
                                } available`}
                          </span>
                        </dd>
                      </div>

                      <div className="outing-info-item">
                        <dt className="outing-info-item__label">
                          <ShieldCheck size={14} aria-hidden="true" />
                          Audience
                        </dt>
                        <dd className="outing-info-item__value">
                          {formatAudienceLabel(outing.audienceGender)}
                        </dd>
                      </div>

                      <div className="outing-info-item">
                        <dt className="outing-info-item__label">
                          <ShieldCheck size={14} aria-hidden="true" />
                          Academic years
                        </dt>
                        <dd className="outing-info-item__value">
                          {formatAcademicYearRange(
                            outing.minAcademicYear,
                            outing.maxAcademicYear,
                          )}
                        </dd>
                      </div>

                      <div className="outing-info-item">
                        <dt className="outing-info-item__label">
                          <ShieldCheck size={14} aria-hidden="true" />
                          Gender preference
                        </dt>
                        <dd className="outing-info-item__value">
                          {formatGenderPreference(outing.audienceGender)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </section>

                {/* D. Host information */}
                <section className="outing-details-section">
                  <h2 className="outing-details-section__title">Host</h2>
                  <div className="outing-host-row">
                    <div className="outing-host-identity">
                      <ProfileAvatar
                        name={outing.host.name}
                        imageUrl={outing.host.profilePhotoUrl}
                        className="outing-host-avatar"
                      />
                      <div>
                        <strong className="outing-host-name">
                          {outing.host.name}
                        </strong>
                        <span className="outing-host-role">
                          {isHost ? "You are hosting this outing" : "Student host"}
                        </span>
                      </div>
                    </div>

                    <Link
                      to={
                        isHost
                          ? "/profile"
                          : `/student/profiles/${outing.host.id}`
                      }
                      className="outing-btn outing-btn--secondary"
                    >
                      View Profile
                    </Link>
                  </div>
                </section>

                {actionError && (
                  <p className="outing-inline-error" role="alert">
                    {actionError}
                  </p>
                )}

                {/* F. Join Outing / Host Action */}
                {renderActionSection(outing)}

                {/* E. Accepted Participants */}
                <section className="outing-details-section">
                  <h2 className="outing-details-section__title">
                    Participants ({outing.approvedParticipants} / {outing.capacity})
                  </h2>
                  {outing.participants.length === 0 ? (
                    <p className="outing-details-empty">
                      No accepted participants yet.
                    </p>
                  ) : (
                    <div className="outing-participants-list">
                      {outing.participants.map((participant, idx) =>
                        participant.id ? (
                          <Link
                            to={`/student/profiles/${participant.id}`}
                            className="outing-participant-pill outing-participant-pill--link"
                            key={participant.id}
                          >
                            <ProfileAvatar
                              name={participant.fullName}
                              imageUrl={participant.profilePhotoUrl}
                              className="outing-participant-avatar"
                            />
                            <span>{participant.fullName}</span>
                          </Link>
                        ) : (
                          <span
                            className="outing-participant-pill"
                            key={`deleted-${idx}`}
                          >
                            <ProfileAvatar
                              name={participant.fullName}
                              imageUrl={participant.profilePhotoUrl}
                              className="outing-participant-avatar"
                            />
                            <span>{participant.fullName}</span>
                          </span>
                        ),
                      )}
                    </div>
                  )}
                </section>

                {/* Post-outing activity opens when the outing has ended and attendance is recorded. */}
                {outing.status !== "cancelled" && new Date(outing.endAt).getTime() < now && (
                  <>
                  <OutingReviews key={outing.id} outingId={outing.id} isHost={isHost}
                    outingStatus={outing.status}
                    onCreated={() => setMemoryPromptOutingId(outing.id)} />
                  {memoryPromptOutingId === outing.id && (
                    <p role="status" className="outing-review-saved">
                      Rating saved. You can share a memory in the section below.
                    </p>
                  )}
                  <OutingMemoriesSection
                    key={outing.id}
                    outingId={outing.id}
                    outingTitle={outing.title}
                    canAttemptPost={isHost || outing.myJoinStatus === "accepted"}
                    onToast={setToast}
                  />
                  </>
                )}

                {/* F07. Outing Participation Mutual Contact Consent */}
                {!isHost && outing.myJoinStatus === "accepted" && (
                  <section className="outing-details-section">
                    <h2 className="outing-details-section__title">
                      Host &amp; participant contact
                    </h2>
                    {participationLoading && !ownParticipation ? (
                      <ContactConsentSkeleton />
                    ) : participationError ? (
                      <div className="outing-details-action-box">
                        <div className="outing-details-action-copy">
                          <strong>Couldn&apos;t load contact consent</strong>
                          <p>{participationError}</p>
                        </div>
                        <button
                          type="button"
                          className="outing-btn outing-btn--secondary"
                          onClick={() => void loadOwnParticipation(outing.id)}
                        >
                          Retry
                        </button>
                      </div>
                    ) : ownParticipation ? (
                      <ContactConsentClasp
                        title={`Contact exchange with ${outing.host.name}`}
                        otherLabel={outing.host.name}
                        myConsent={ownParticipation.studentContactConsent}
                        otherConsent={ownParticipation.hostContactConsent}
                        contact={ownParticipation.hostContact}
                        busy={consentBusy}
                        error={consentError}
                        onSetConsent={handleStudentConsent}
                        onRefresh={() => loadOwnParticipation(outing.id)}
                      />
                    ) : null}
                  </section>
                )}

                {/* G. Outing Carpool */}
                <section className="outing-details-section">
                  <div className="outing-carpool-card">
                    <div className="outing-carpool-copy">
                      <div className="outing-carpool-heading">
                        <Car size={17} aria-hidden="true" />
                        <h2>Going together · Outing Carpool</h2>
                      </div>
                      <p>
                        {isHost || outing.myJoinStatus === "accepted"
                          ? "Offer spare seats or request a ride with accepted members of this outing."
                          : "Carpool ride coordination unlocks once your join request for this outing is accepted."}
                      </p>
                    </div>
                    {(isHost || outing.myJoinStatus === "accepted") && (
                      <Link
                        to={`/student/outings/${outing.id}/carpool`}
                        className="outing-btn outing-btn--primary"
                      >
                        <Car size={16} aria-hidden="true" />
                        Open Outing Carpool
                      </Link>
                    )}
                  </div>
                </section>

                {/* H. Report Outing (Non-host only) */}
                {!isHost && (
                  <footer className="outing-details-report-bar">
                    <span>Notice misleading or unsafe content?</span>
                    <button
                      type="button"
                      className="outing-report-link"
                      onClick={handleOpenReport}
                    >
                      <Flag size={14} aria-hidden="true" />
                      Report Outing
                    </button>
                  </footer>
                )}
              </div>
            </article>
          ) : null}
        </div>
      </main>

      {reportOpen && outing && (
        <Modal
          title="Report Outing"
          description={`Submit a moderation report for "${outing.title}".`}
          onClose={() => {
            if (!reportBusy) setReportOpen(false);
          }}
          footer={
            <>
              <button
                type="button"
                className="outing-btn outing-btn--secondary"
                onClick={() => setReportOpen(false)}
                disabled={reportBusy}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="report-outing-form"
                className="outing-btn outing-btn--danger"
                disabled={reportBusy}
              >
                {reportBusy ? "Submitting..." : "Submit Report"}
              </button>
            </>
          }
        >
          <form
            id="report-outing-form"
            className="outing-report-form"
            onSubmit={handleSubmitReport}
          >
            <div className="outing-modal-field">
              <label htmlFor="report-severity">Severity</label>
              <select
                id="report-severity"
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

            <div className="outing-modal-field">
              <label htmlFor="report-reason">
                Reason (minimum 10 characters)
              </label>
              <textarea
                id="report-reason"
                rows={4}
                maxLength={2000}
                value={reportReason}
                onChange={(event) => setReportReason(event.target.value)}
                placeholder="Describe what seems wrong or unsafe about this outing..."
                disabled={reportBusy}
                required
              />
            </div>

            {reportError && (
              <p className="outing-inline-error" role="alert">
                {reportError}
              </p>
            )}
          </form>
        </Modal>
      )}

      {completeOpen && <Modal title="Complete outing?" onClose={() => { if (!completeBusy) setCompleteOpen(false); }}><p>Mark “{outing?.title}” as completed?</p>{completeError && <p role="alert" className="outing-inline-error">{completeError}</p>}<div className="outing-host-actions"><button type="button" className="admin-button" disabled={completeBusy} onClick={() => setCompleteOpen(false)}>Back</button><button type="button" className="admin-button admin-button--primary" disabled={completeBusy} onClick={() => void handleComplete()}>{completeBusy ? "Completing…" : "Complete outing"}</button></div></Modal>}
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

export default OutingDetailsPage;
