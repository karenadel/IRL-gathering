import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Calendar, MapPin, PlusCircle, Settings, UsersRound } from "lucide-react";

import StudentSidebar from "../../student-home/components/StudentSidebar";
import "../../student-home/styles/student-home.css";
import "../styles/discover-outings.css";
import "../styles/student-outings.css";
import { useAuth } from "../../auth/hooks/useAuth";
import { OutingCardSkeleton } from "../../../shared/components/Skeleton";
import { getApiError, type ApiError } from "../../../shared/utils/getErrorMessage";
import {
  completeOuting,
  getHostedOutings,
  getOutingHistory,
  getParticipatingOutings,
} from "../services/outingService";
import type {
  HistoryOutingItem,
  HostedOutingItem,
  ParticipatingOutingItem,
} from "../types/outing.types";
import {
  formatOutingBudget,
  formatOutingDateTime,
} from "../utils/outingFormatters";
import { getOutingCoverSrc, handleOutingImageError } from "../utils/outingMedia";

import OutingSaveIcons from "../components/OutingSaveIcons";
import HostRequestsDialog from "../components/HostRequestsDialog";
import Modal from "../../admin/components/Modal";
import "../../admin/components/admin-ui.css";
import { refreshNotifications } from "../../notifications/notification-context";
import "../styles/outing-actions.css";
import PageThemeToggle from "../../../shared/theme/PageThemeToggle";
type OutingsTab = "hosting" | "participating" | "history";
type HostScope = "all" | "upcoming" | "completed" | "cancelled";
type ParticipatingScope = "all" | "accepted" | "pending";

function parseTab(value: string | null): OutingsTab {
  if (value === "participating" || value === "history") return value;
  return "hosting";
}

function MyOutingsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const canLoad =
    !authLoading && Boolean(user && user.role === "student" && user.emailVerified);

  const [retryCount, setRetryCount] = useState(0);
  const loadingRequest = useRef(false);
  const requestVersion = useRef(0);
  const loadedKey = useRef("");
  const [backgroundError, setBackgroundError] = useState<ApiError | null>(null);
  const [requestsId, setRequestsId] = useState<string | null>(null);
  const [completeTarget, setCompleteTarget] = useState<HostedOutingItem | null>(null);
  const [completing, setCompleting] = useState(false);
  const [completeError, setCompleteError] = useState("");
  const requestTarget = searchParams.get("requests") ?? requestsId;
  const closeRequests = () => { setRequestsId(null); setSearchParams(params => { const next = new URLSearchParams(params); next.delete("requests"); return next; }, { replace: true }); };
  async function finishOuting() {
    if (!completeTarget || completing) return;
    setCompleting(true); setCompleteError("");
    try { await completeOuting(completeTarget.id); setCompleteTarget(null); setRetryCount(x => x + 1); refreshNotifications(); }
    catch (e) { setCompleteError(getApiError(e).message); }
    finally { setCompleting(false); }
  }
  const tab = parseTab(searchParams.get("tab"));
  const [now, setNow] = useState(Date.now);
  // Clock changes enable time-dependent actions without refetching the list.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") setNow(Date.now());
    }, 30_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!canLoad) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible" && !loadingRequest.current) setRetryCount(x => x + 1);
    }, 60_000);
    return () => clearInterval(timer);
  }, [canLoad]);
  const [hostScope, setHostScope] = useState<HostScope>("all");
  const [participatingScope, setParticipatingScope] =
    useState<ParticipatingScope>("all");
  const [page, setPage] = useState(1);

  // Refreshes keep the same display key so existing cards remain mounted.
  const fetchKey = `${tab}|h=${hostScope}|p=${participatingScope}|page=${page}`;

  const [listState, setListState] = useState<{
    key: string;
    hosted: HostedOutingItem[];
    participating: ParticipatingOutingItem[];
    history: HistoryOutingItem[];
    totalPages: number;
    currentPage: number;
    error: ApiError | null;
  }>({
    key: "",
    hosted: [],
    participating: [],
    history: [],
    totalPages: 1,
    currentPage: 1,
    error: null,
  });

  useEffect(() => {
    if (!canLoad) return;
    let cancelled = false;
    const request = ++requestVersion.current;

    const load = async () => {
      if (tab === "hosting") {
        const res = await getHostedOutings(hostScope, page);
        if (cancelled || request !== requestVersion.current) return;
        loadedKey.current = fetchKey;
        setBackgroundError(null);
        setListState({
          key: fetchKey,
          hosted: res.outings,
          participating: [],
          history: [],
          totalPages: res.pagination.totalPages,
          currentPage: res.pagination.page,
          error: null,
        });
      } else if (tab === "participating") {
        const res = await getParticipatingOutings(participatingScope, page);
        if (cancelled || request !== requestVersion.current) return;
        loadedKey.current = fetchKey;
        setBackgroundError(null);
        setListState({
          key: fetchKey,
          hosted: [],
          participating: res.outings,
          history: [],
          totalPages: res.pagination.totalPages,
          currentPage: res.pagination.page,
          error: null,
        });
      } else {
        const res = await getOutingHistory(page);
        if (cancelled || request !== requestVersion.current) return;
        loadedKey.current = fetchKey;
        setBackgroundError(null);
        setListState({
          key: fetchKey,
          hosted: [],
          participating: [],
          history: res.outings,
          totalPages: res.pagination.totalPages,
          currentPage: res.pagination.page,
          error: null,
        });
      }
    };

    const run = async () => {
      // StrictMode's discarded first effect must not issue a duplicate request.
      if (cancelled) return;
      loadingRequest.current = true;
      try { await load(); } catch (error) {
        if (cancelled || request !== requestVersion.current) return;
        if (loadedKey.current === fetchKey) {
          setBackgroundError(getApiError(error));
          return;
        }
        loadedKey.current = "";
        setListState({
          key: fetchKey,
          hosted: [],
          participating: [],
          history: [],
          totalPages: 1,
          currentPage: 1,
          error: getApiError(error),
        });
      } finally { if (!cancelled) loadingRequest.current = false; }
    };
    queueMicrotask(() => { void run(); });

    return () => {
      cancelled = true;
    };
  }, [canLoad, tab, hostScope, participatingScope, page, fetchKey, retryCount]);

  const isLoading = authLoading || (canLoad && listState.key !== fetchKey);
  const hideHeaderHostButton =
    tab === "hosting" &&
    !isLoading &&
    !listState.error &&
    listState.hosted.length === 0;

  const updateSaved = (id: string, isSaved: boolean, reminderEnabled: boolean) => {
    requestVersion.current++;
    setListState(old => ({
      ...old,
      hosted: old.hosted.map(item => item.id === id ? { ...item, isSaved, reminderEnabled } : item),
      participating: old.participating.map(item => item.id === id ? { ...item, isSaved, reminderEnabled } : item),
      history: old.history.map(item => item.id === id ? { ...item, isSaved, reminderEnabled } : item),
    }));
  };
  const handleSelectTab = (nextTab: OutingsTab) => {
    setPage(1);
    setSearchParams(nextTab === "hosting" ? {} : { tab: nextTab });
  };

  const statusPillClass = (status: string) => {
    if (status === "cancelled" || status === "rejected") {
      return "student-status-pill is-danger";
    }
    if (status === "completed" || status === "closed") {
      return "student-status-pill is-muted";
    }
    return "student-status-pill";
  };

  return (
    <div className="student-home-layout">
      <StudentSidebar />
      {requestTarget && <HostRequestsDialog outingId={requestTarget} onClose={closeRequests} onChanged={() => setRetryCount(x => x + 1)} />}
      {completeTarget && <Modal title="Complete outing?" onClose={() => { if (!completing) setCompleteTarget(null); }}><p>Mark “{completeTarget.title}” as completed?</p>{completeError && <p role="alert">{completeError}</p>}<button type="button" className="admin-button" disabled={completing} onClick={() => setCompleteTarget(null)}>Back</button><button type="button" className="admin-button admin-button--primary" disabled={completing} onClick={() => void finishOuting()}>{completing ? "Completing…" : "Complete outing"}</button></Modal>}

      <main className="student-home-main">
        <PageThemeToggle />
        <div className="student-outings-page">
          <header className="student-outings-header">
            <div>
              <span className="dashboard-eyebrow">Your Outings</span>
              <h1>My Outings</h1>
              <p>
                Track gatherings you host, outings you&apos;ve requested or
                joined, and your past outing history.
              </p>
            </div>

            {!hideHeaderHostButton && (
              <Link to="/student/outings/create" className="discover-host-button">
                <PlusCircle size={17} aria-hidden="true" />
                <span>Host an Outing</span>
              </Link>
            )}
          </header>

          <div className="student-outings-tabs">
            <div className="student-tab-group" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "hosting"}
                className={`student-tab-btn ${tab === "hosting" ? "is-active" : ""}`}
                onClick={() => handleSelectTab("hosting")}
              >
                Hosting
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "participating"}
                className={`student-tab-btn ${tab === "participating" ? "is-active" : ""}`}
                onClick={() => handleSelectTab("participating")}
              >
                Joined &amp; Requested
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "history"}
                className={`student-tab-btn ${tab === "history" ? "is-active" : ""}`}
                onClick={() => handleSelectTab("history")}
              >
                History
              </button>
            </div>

            {tab === "hosting" && (
              <div className="student-outings-subfilter">
                <label htmlFor="host-scope-select">Filter</label>
                <select
                  id="host-scope-select"
                  className="discover-select"
                  value={hostScope}
                  onChange={(event) => {
                    setHostScope(event.target.value as HostScope);
                    setPage(1);
                  }}
                >
                  <option value="all">All hosted</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            )}

            {tab === "participating" && (
              <div className="student-outings-subfilter">
                <label htmlFor="part-scope-select">Status</label>
                <select
                  id="part-scope-select"
                  className="discover-select"
                  value={participatingScope}
                  onChange={(event) => {
                    setParticipatingScope(
                      event.target.value as ParticipatingScope,
                    );
                    setPage(1);
                  }}
                >
                  <option value="all">Accepted &amp; Pending</option>
                  <option value="accepted">Accepted only</option>
                  <option value="pending">Pending only</option>
                </select>
              </div>
            )}
          </div>

          {!isLoading && !listState.error && backgroundError && (
            <div className="dashboard-state-box dashboard-state-box--error" role="status">
              <span>{backgroundError.message}</span>
              <button type="button" className="dashboard-retry-button" onClick={() => setRetryCount(count => count + 1)}>Retry</button>
            </div>
          )}
          {isLoading ? (
            <div className="discover-grid" role="status" aria-label="Loading your outings">
              {[0, 1, 2, 3].map((index) => (
                <OutingCardSkeleton key={index} />
              ))}
            </div>
          ) : listState.error ? (
            <div
              className="dashboard-state-box dashboard-state-box--error"
              role="alert"
            >
              <span>{listState.error.message}</span>
              <button
                type="button"
                className="dashboard-retry-button"
                onClick={() => setRetryCount((count) => count + 1)}
              >
                Retry
              </button>
            </div>
          ) : tab === "hosting" ? (
            listState.hosted.length === 0 ? (
              <div className="student-outings-empty">
                <span className="student-outings-empty__icon" aria-hidden="true">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </span>
                <h2>No hosted outings yet</h2>
                <p>
                  Start your own campus hangout, pick a spot, set the vibe, and
                  invite students who share your interests.
                </p>
                <div className="student-outings-empty__actions">
                  <Link
                    to="/student/outings/create"
                    className="discover-host-button"
                  >
                    Host an Outing
                  </Link>
                  <Link
                    to="/student/discover"
                    className="student-outings-empty__secondary"
                  >
                    Browse Discover
                  </Link>
                </div>
              </div>
            ) : (
              <div className="discover-grid">
                {listState.hosted.map((outing) => {
                  const detailPath = `/student/outings/${outing.id}`;
                  const managePath = `/student/outings/${outing.id}/manage`;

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
                        <OutingSaveIcons outing={outing} onChanged={(saved, enabled) => updateSaved(outing.id, saved, enabled)} />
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
                      </div>

                      <div className="discover-card__body">
                        <div className="discover-card__badges">
                          <span className={statusPillClass(outing.status)}>
                            {outing.status}
                          </span>
                          {outing.pendingRequests > 0 && (
                            <span className="student-pending-pill">
                              {outing.pendingRequests} pending{" "}
                              {outing.pendingRequests === 1
                                ? "request"
                                : "requests"}
                            </span>
                          )}
                        </div>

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
                            <UsersRound size={14} aria-hidden="true" />
                            <span>
                              {outing.approvedParticipants} / {outing.capacity}{" "}
                              joined · {formatOutingBudget(outing.budgetPerPerson)}
                            </span>
                          </div>
                        </div>

                        <div className="discover-card__footer">
                          <div className="student-outings-card-actions">
                            <button type="button" className="outing-reminder-toggle" onClick={() => setRequestsId(outing.id)}>Requests · {outing.pendingRequests}</button>
                            {outing.status === "open" && new Date(outing.endAt).getTime() <= now && <button type="button" className="admin-button admin-button--primary" onClick={() => { setCompleteError(""); setCompleteTarget(outing); }}>Complete outing</button>}
                            <Link
                              to={managePath}
                              className="discover-details-link"
                            >
                              <Settings size={13} aria-hidden="true" />
                              Manage
                            </Link>
                            <Link
                              to={detailPath}
                              className="discover-details-link"
                            >
                              View Outing →
                            </Link>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          ) : tab === "participating" ? (
            listState.participating.length === 0 ? (
              <div className="student-outings-empty">
                <span className="student-outings-empty__icon" aria-hidden="true">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" />
                  </svg>
                </span>
                <h2>No joined or requested outings</h2>
                <p>
                  Explore upcoming outings on Discover and request to join one.
                </p>
                <div className="student-outings-empty__actions">
                  <Link to="/student/discover" className="discover-host-button">
                    Explore Discover
                  </Link>
                </div>
              </div>
            ) : (
              <div className="discover-grid">
                {listState.participating.map((outing) => {
                  const detailPath = `/student/outings/${outing.id}`;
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
                        <OutingSaveIcons outing={outing} onChanged={(saved, enabled) => updateSaved(outing.id, saved, enabled)} />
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
                      </div>

                      <div className="discover-card__body">
                        <div className="discover-card__badges">
                          <span className={statusPillClass(outing.joinStatus)}>
                            Request: {outing.joinStatus}
                          </span>
                          <span className={statusPillClass(outing.status)}>
                            {outing.status}
                          </span>
                        </div>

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
                            <UsersRound size={14} aria-hidden="true" />
                            <span>
                              Hosted by {outing.host.name} ·{" "}
                              {formatOutingBudget(outing.budgetPerPerson)}
                            </span>
                          </div>
                        </div>

                        <div className="discover-card__footer">
                          <div className="discover-card__pricing">
                            <strong>
                              {outing.approvedParticipants} / {outing.capacity}
                            </strong>
                            <span>participants</span>
                          </div>
                          <Link
                            to={detailPath}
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
            )
          ) : listState.history.length === 0 ? (
            <div className="student-outings-empty">
              <span className="student-outings-empty__icon" aria-hidden="true">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
              </span>
              <h2>No outing history yet</h2>
              <p>
                Past outings you hosted or attended will appear here once they
                have finished or been completed.
              </p>
            </div>
          ) : (
            <div className="discover-grid">
              {listState.history.map((outing) => {
                const detailPath = `/student/outings/${outing.id}`;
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
                        <OutingSaveIcons outing={outing} onChanged={(saved, enabled) => updateSaved(outing.id, saved, enabled)} />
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
                    </div>

                    <div className="discover-card__body">
                      <div className="discover-card__badges">
                        <span className="discover-card__pill">
                          {outing.myRole === "host" ? "Hosted" : "Joined"}
                        </span>
                        <span className={statusPillClass(outing.status)}>
                          {outing.status}
                        </span>
                      </div>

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
                      </div>

                      <div className="discover-card__footer">
                        <div className="discover-card__pricing">
                          <strong>
                            {outing.approvedParticipants} / {outing.capacity}
                          </strong>
                          <span>
                            {outing.attendanceStatus &&
                            outing.attendanceStatus !== "not_recorded"
                              ? `Attendance: ${outing.attendanceStatus}`
                              : "Past outing"}
                          </span>
                        </div>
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

          {!isLoading && !listState.error && listState.totalPages > 1 && (
            <nav
              className="discover-pagination"
              aria-label="My outings pagination"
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
                Page {listState.currentPage} of {listState.totalPages}
              </span>
              <button
                type="button"
                className="discover-page-button"
                disabled={page >= listState.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next →
              </button>
            </nav>
          )}
        </div>
      </main>
    </div>
  );
}

export default MyOutingsPage;
