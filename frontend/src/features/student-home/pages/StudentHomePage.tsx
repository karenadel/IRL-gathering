
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import StudentSidebar from "../components/StudentSidebar";
import "../styles/student-home.css";
import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { getHostedOutings, getOutingHistory, getParticipatingOutings, getRecommendedOutings } from "../../outings/services/outingService";
import {
  getStudentQuests,
  type QuestSummary,
  type StudentQuest,
} from "../../quests/api/quests.api";
import type {
  HistoryOutingItem,
  HostedOutingItem,
  OutingSummary,
  ParticipatingOutingItem,
} from "../../outings/types/outing.types";
import {
  getOutingCoverSrc,
  handleOutingImageError,
} from "../../outings/utils/outingMedia";
import {
  CalendarCheck,
  UsersRound,
  Megaphone,
  type LucideIcon,
} from "lucide-react";

type Stat = {
  label: string;
  value: string;
  period: string;
  note: string;
  icon: LucideIcon | string;
  color: string;
};

type SectionStatus<T> = {
  loading: boolean;
  error: string | null;
  data: T | null;
};

interface HostedSummary {
  totalAll: number;
  upcomingCount: number;
  nextUpcoming: HostedOutingItem | null;
  lastHosted: HostedOutingItem | null;
}

interface ParticipatingSummary {
  upcomingCount: number;
  nextUpcoming: ParticipatingOutingItem | null;
}

interface HistorySummary {
  completedJoinedCount: number;
  lastJoined: HistoryOutingItem | null;
  isPartial: boolean;
}

function formatStatCount(count: number): string {
  return count < 10 ? `0${count}` : String(count);
}

function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  });
}

function formatCardDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Date TBA";

  const datePart = date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  });
  const timePart = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  return `${datePart} · ${timePart}`;
}

function formatTimeOnly(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatMonthDay(isoDate: string): { day: string; month: string } {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return { day: "--", month: "---" };
  }

  return {
    day: String(date.getDate()).padStart(2, "0"),
    month: date
      .toLocaleDateString("en-US", { month: "short" })
      .toUpperCase(),
  };
}

function formatBudget(budgetPerPerson: string | null): string {
  if (budgetPerPerson === null) return "Free";
  const amount = Number(budgetPerPerson);
  if (!Number.isFinite(amount) || amount <= 0) return "Free";
  return `EGP ${amount}`;
}

function pickLatestHosted(outings: HostedOutingItem[]): HostedOutingItem | null {
  if (outings.length === 0) return null;

  const now = Date.now();
  const completedOrPast = outings
    .filter(
      (outing) =>
        outing.status === "completed" || new Date(outing.startAt).getTime() <= now,
    )
    .sort(
      (a, b) => new Date(b.endAt).getTime() - new Date(a.endAt).getTime(),
    );

  if (completedOrPast.length > 0) {
    return completedOrPast[0];
  }

  const byStartDesc = [...outings].sort(
    (a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime(),
  );

  return byStartDesc[0] ?? null;
}

function StudentHomePage() {
  const { user, isLoading: authLoading } = useAuth();
  const canLoadStudentData =
    !authLoading && Boolean(user && user.role === "student" && user.emailVerified);

  const [retryCount, setRetryCount] = useState(0);

  const [recommendedState, setRecommendedState] = useState<
    SectionStatus<OutingSummary[]>
  >({ loading: true, error: null, data: null });

  const [hostedState, setHostedState] = useState<
    SectionStatus<HostedSummary>
  >({ loading: true, error: null, data: null });

  const [participatingState, setParticipatingState] = useState<
    SectionStatus<ParticipatingSummary>
  >({ loading: true, error: null, data: null });

  const [historyState, setHistoryState] = useState<
    SectionStatus<HistorySummary>
  >({ loading: true, error: null, data: null });

  const [questsState, setQuestsState] = useState<
    SectionStatus<{ quests: StudentQuest[]; summary: QuestSummary }>
  >({ loading: true, error: null, data: null });

  useEffect(() => {
    if (authLoading || !canLoadStudentData) return;

    let cancelled = false;

    async function loadDashboard() {
      const [recResult, hostedAllResult, participatingResult, historyResult, questsResult] =
        await Promise.allSettled([
          getRecommendedOutings(1),
          getHostedOutings("all", 1),
          getParticipatingOutings("accepted", 1),
          getOutingHistory(1),
          getStudentQuests(),
        ]);

      if (cancelled) return;

      if (recResult.status === "fulfilled") {
        setRecommendedState({
          loading: false,
          error: null,
          data: recResult.value.recommendations,
        });
      } else {
        setRecommendedState({
          loading: false,
          error: getApiError(recResult.reason).message,
          data: null,
        });
      }

      if (participatingResult.status === "fulfilled") {
        setParticipatingState({
          loading: false,
          error: null,
          data: {
            upcomingCount: participatingResult.value.pagination.totalItems,
            nextUpcoming: participatingResult.value.outings[0] ?? null,
          },
        });
      } else {
        setParticipatingState({
          loading: false,
          error: getApiError(participatingResult.reason).message,
          data: null,
        });
      }

      if (hostedAllResult.status === "fulfilled") {
        const allRes = hostedAllResult.value;
        if (allRes.pagination.totalPages <= 1) {
          const nowMs = Date.now();
          const upcoming = allRes.outings
            .filter(
              (outing) =>
                outing.status === "open" &&
                new Date(outing.startAt).getTime() > nowMs,
            )
            .sort(
              (a, b) =>
                new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
            );

          setHostedState({
            loading: false,
            error: null,
            data: {
              totalAll: allRes.pagination.totalItems,
              upcomingCount: upcoming.length,
              nextUpcoming: upcoming[0] ?? null,
              lastHosted: pickLatestHosted(allRes.outings),
            },
          });
        } else {
          const [upcomingRes, completedRes] = await Promise.allSettled([
            getHostedOutings("upcoming", 1),
            getHostedOutings("completed", 1),
          ]);

          if (cancelled) return;

          const upcomingCount =
            upcomingRes.status === "fulfilled"
              ? upcomingRes.value.pagination.totalItems
              : 0;
          const nextUpcoming =
            upcomingRes.status === "fulfilled"
              ? (upcomingRes.value.outings[0] ?? null)
              : null;
          const lastHosted =
            completedRes.status === "fulfilled" &&
            completedRes.value.outings.length > 0
              ? completedRes.value.outings[0]
              : pickLatestHosted(allRes.outings);

          setHostedState({
            loading: false,
            error: null,
            data: {
              totalAll: allRes.pagination.totalItems,
              upcomingCount,
              nextUpcoming,
              lastHosted,
            },
          });
        }
      } else {
        setHostedState({
          loading: false,
          error: getApiError(hostedAllResult.reason).message,
          data: null,
        });
      }

      if (historyResult.status === "fulfilled") {
        const firstPage = historyResult.value;
        const firstJoined = firstPage.outings.filter(
          (outing) => outing.myRole === "participant",
        );
        let completedJoinedCount = firstJoined.length;
        const lastJoined = firstJoined[0] ?? null;
        let isPartial = false;

        if (firstPage.pagination.totalPages > 1) {
          const maxPages = Math.min(firstPage.pagination.totalPages, 10);
          isPartial = firstPage.pagination.totalPages > 10;

          const extraPages = await Promise.allSettled(
            Array.from({ length: maxPages - 1 }, (_, index) =>
              getOutingHistory(index + 2),
            ),
          );

          if (cancelled) return;

          for (const pageResult of extraPages) {
            if (pageResult.status === "fulfilled") {
              completedJoinedCount += pageResult.value.outings.filter(
                (outing) => outing.myRole === "participant",
              ).length;
            } else {
              isPartial = true;
            }
          }
        }

        setHistoryState({
          loading: false,
          error: null,
          data: {
            completedJoinedCount,
            lastJoined,
            isPartial,
          },
        });
      } else {
        setHistoryState({
          loading: false,
          error: getApiError(historyResult.reason).message,
          data: null,
        });
      }

      if (questsResult.status === "fulfilled") {
        setQuestsState({
          loading: false,
          error: null,
          data: questsResult.value,
        });
      } else {
        setQuestsState({
          loading: false,
          error: getApiError(questsResult.reason).message,
          data: null,
        });
      }
    }

    void loadDashboard();

    return () => {
      cancelled = true;
    };
  }, [authLoading, canLoadStudentData, user?.id, retryCount]);

  const handleRetry = () => {
    setRecommendedState((prev) => ({ ...prev, loading: true, error: null }));
    setHostedState((prev) => ({ ...prev, loading: true, error: null }));
    setParticipatingState((prev) => ({ ...prev, loading: true, error: null }));
    setHistoryState((prev) => ({ ...prev, loading: true, error: null }));
    setQuestsState((prev) => ({ ...prev, loading: true, error: null }));
    setRetryCount((count) => count + 1);
  };

  const isRecommendedLoading = authLoading || (canLoadStudentData && recommendedState.loading);
  const isHostedLoading = authLoading || (canLoadStudentData && hostedState.loading);
  const isParticipatingLoading = authLoading || (canLoadStudentData && participatingState.loading);
  const isHistoryLoading = authLoading || (canLoadStudentData && historyState.loading);
  const isQuestsLoading = authLoading || (canLoadStudentData && questsState.loading);

  const hostedValue = isHostedLoading
    ? "..."
    : hostedState.data
      ? formatStatCount(hostedState.data.totalAll)
      : canLoadStudentData
        ? "—"
        : "00";

  const joinedLoading = isParticipatingLoading || isHistoryLoading;
  const joinedReady = participatingState.data && historyState.data;
  const joinedValue = joinedLoading
    ? "..."
    : joinedReady
      ? formatStatCount(
          participatingState.data!.upcomingCount +
            historyState.data!.completedJoinedCount,
        )
      : participatingState.data
        ? formatStatCount(participatingState.data.upcomingCount)
        : canLoadStudentData
          ? "—"
          : "00";

  const joinedPeriod = joinedReady
    ? historyState.data!.isPartial
      ? "RECENT"
      : "UPCOMING & PAST"
    : participatingState.data
      ? "UPCOMING"
      : "ALL TIME";

  const upcomingLoading = isHostedLoading || isParticipatingLoading;
  const upcomingValue = upcomingLoading
    ? "..."
    : hostedState.data && participatingState.data
      ? formatStatCount(
          hostedState.data.upcomingCount + participatingState.data.upcomingCount,
        )
      : canLoadStudentData
        ? "—"
        : "00";

  const stats: Stat[] = [
    {
      label: "Hosted outings",
      value: hostedValue,
      period: "ALL TIME",
      note: "Outings you organized",
      icon: CalendarCheck,
      color: "berry",
    },
    {
      label: "Joined outings",
      value: joinedValue,
      period: joinedPeriod,
      note: "Memories made together",
      icon: UsersRound,
      color: "lavender",
    },
    {
      label: "Upcoming plans",
      value: upcomingValue,
      period: "UPCOMING",
      note: "Your next adventures",
      icon: Megaphone,
      color: "peach",
    },
    {
      label: "Quest points",
      value: isQuestsLoading
        ? "..."
        : questsState.data
          ? questsState.data.summary.totalPoints < 10
            ? formatStatCount(questsState.data.summary.totalPoints)
            : questsState.data.summary.totalPoints.toLocaleString("en-US")
          : canLoadStudentData
            ? "—"
            : "00",
      period: isQuestsLoading
        ? "LOADING"
        : questsState.data
          ? `LEVEL ${questsState.data.summary.level}`
          : canLoadStudentData
            ? "UNAVAILABLE"
            : "LEVEL 1",
      note: isQuestsLoading
        ? "Checking your progress"
        : questsState.data
          ? `${questsState.data.summary.completedQuests} ${
              questsState.data.summary.completedQuests === 1 ? "quest" : "quests"
            } · ${questsState.data.summary.badges} ${
              questsState.data.summary.badges === 1 ? "badge" : "badges"
            }`
          : questsState.error
            ? "Couldn't load quest points"
            : "Complete quests to earn points",
      icon: "♛",
      color: "plum",
    },
  ];

  const lastJoinedOuting =
    historyState.data?.lastJoined ?? participatingState.data?.nextUpcoming ?? null;
  const lastHostedOuting = hostedState.data?.lastHosted ?? null;

  const upcomingCandidates: Array<{
    outing: OutingSummary;
    tag: string;
  }> = [];

  if (hostedState.data?.nextUpcoming) {
    upcomingCandidates.push({
      outing: hostedState.data.nextUpcoming,
      tag: "NEXT UP · HOSTING",
    });
  }

  if (participatingState.data?.nextUpcoming) {
    upcomingCandidates.push({
      outing: participatingState.data.nextUpcoming,
      tag: "NEXT UP · JOINED",
    });
  }

  upcomingCandidates.sort(
    (a, b) =>
      new Date(a.outing.startAt).getTime() -
      new Date(b.outing.startAt).getTime(),
  );

  const nextUpcomingItem = upcomingCandidates[0] ?? null;
  const recommendations = recommendedState.data?.slice(0, 3) ?? [];

  return (
    <div className="student-home-layout">
      <StudentSidebar />

      <main className="student-home-main">
        <div className="student-dashboard">
          <div className="dashboard-topline">
            <div>
              <span className="dashboard-eyebrow">
                YOUR CAMPUS, YOUR PLANS
              </span>
              <p className="dashboard-date">Your student space</p>
            </div>
          </div>

          {/* HERO */}
          <section className="dashboard-hero">
            <div className="hero-decoration hero-decoration-one" />
            <div className="hero-decoration hero-decoration-two" />

            <div className="hero-content">
              <span className="hero-kicker">A LITTLE MORE LIFE, A LOT MORE IRL</span>

              <h1>
                Welcome back, {user?.fullName?.split(" ")[0] || "there"}!
                <br />
                <em>Ready to make new memories?</em>
              </h1>

              <p>
                Your next favorite campus story might be one outing away.
                Find your people and make it happen.
              </p>

              <div className="hero-actions">
                <Link to="/student/discover" className="hero-primary-button">
                  Discover outings <span>↗</span>
                </Link>

                <Link to="/student/outings/create" className="hero-secondary-button">
                  + Host an outing
                </Link>
              </div>
            </div>

            <div className="hero-image-wrap" aria-hidden="true">
              <img
                src="/images/hands-community.webp"
                alt=""
                className="hero-image"
              />
            </div>
          </section>

          {/* STATS */}
          <section className="dashboard-section">
            <div className="dashboard-section-heading">
              <div>
                <span className="section-eyebrow">THE BIG PICTURE</span>
                <h2>Your activity</h2>
              </div>
              <span className="section-caption">A snapshot of your IRL journey</span>
            </div>

            <div className="dashboard-stats-grid">
              {stats.map((stat) => (
                <article
                  className={`dashboard-stat-card stat-${stat.color}`}
                  key={stat.label}
                >
                  <div className="stat-card-top">
                    <span className="stat-icon">
                      {typeof stat.icon === "string" ? (
                        stat.icon
                      ) : (
                        <stat.icon size={24} strokeWidth={1.8} />
                      )}
                    </span>
                    <span className="stat-period">{stat.period}</span>
                  </div>
                  <strong className="stat-value">{stat.value}</strong>
                  <span className="stat-label">{stat.label}</span>
                  <span className="stat-note">{stat.note}</span>
                </article>
              ))}
            </div>
          </section>

          {/* ACTIVITY + QUEST */}
          <section className="dashboard-middle-grid">
            <article className="dashboard-panel activity-panel">
              <div className="panel-heading">
                <div>
                  <span className="section-eyebrow">YOUR RECENT MOMENTS</span>
                  <h2>Latest activity</h2>
                </div>
                <span className="panel-sparkle">✳</span>
              </div>

              <div className="activity-list">
                <div className="activity-row">
                  <span className="activity-icon activity-icon-joined">
                    <UsersRound size={21} strokeWidth={1.8} />
                  </span>
                  <div className="activity-copy">
                    <strong>Last joined outing</strong>
                    <span>
                      {isHistoryLoading || isParticipatingLoading
                        ? "Loading..."
                        : historyState.error && participatingState.error
                          ? "Couldn't load joined activity"
                          : lastJoinedOuting
                            ? lastJoinedOuting.title
                            : "No joined outings yet"}
                    </span>
                  </div>
                  <time>
                    {lastJoinedOuting
                      ? formatShortDate(lastJoinedOuting.startAt)
                      : "—"}
                  </time>
                </div>

                <div className="activity-row">
                  <span className="activity-icon activity-icon-hosted">
                    <CalendarCheck size={21} strokeWidth={1.8} />
                  </span>
                  <div className="activity-copy">
                    <strong>Last hosted outing</strong>
                    <span>
                      {isHostedLoading
                        ? "Loading..."
                        : hostedState.error
                          ? "Couldn't load hosted activity"
                          : lastHostedOuting
                            ? lastHostedOuting.title
                            : "No hosted outings yet"}
                    </span>
                  </div>
                  <time>
                    {lastHostedOuting
                      ? formatShortDate(lastHostedOuting.startAt)
                      : "—"}
                  </time>
                </div>
              </div>

              <Link to="/student/outings" className="text-link">
                See your outings <span>→</span>
              </Link>
            </article>

            {(() => {
              const questSummary = questsState.data?.summary ?? null;
              const questList = questsState.data?.quests ?? [];
              const claimableCount = questList.filter((q) => q.canComplete).length;
              const nextActiveQuest =
                questList.find((q) => q.canComplete) ??
                questList.find((q) => q.state === "active" && !q.completed) ??
                null;
              const levelPercent = questSummary
                ? Math.max(
                    0,
                    Math.min(
                      100,
                      (questSummary.pointsIntoLevel /
                        Math.max(1, questSummary.levelSpan)) *
                        100,
                    ),
                  )
                : 0;

              return (
                <article className="dashboard-quest">
                  <div className="quest-topline">
                    <span className="quest-badge-icon">♛</span>
                    <span className="quest-status">
                      {isQuestsLoading
                        ? "LOADING QUESTS"
                        : questSummary
                          ? questSummary.rank !== null
                            ? `RANK #${questSummary.rank}`
                            : questSummary.levelTitle.toUpperCase()
                          : "QUESTS"}
                    </span>
                  </div>

                  <span className="quest-overline">
                    {questSummary
                      ? `LEVEL ${questSummary.level} · ${questSummary.levelTitle.toUpperCase()}`
                      : "QUESTS & BADGES"}
                  </span>
                  <h2>
                    {isQuestsLoading
                      ? "Loading your quests…"
                      : questsState.error
                        ? "Couldn't load quest progress"
                        : claimableCount > 0
                          ? `${claimableCount} ${
                              claimableCount === 1 ? "quest" : "quests"
                            } ready to claim!`
                          : nextActiveQuest
                            ? nextActiveQuest.name
                            : `Level ${questSummary?.level ?? 1} · ${
                                questSummary?.levelTitle ?? "Newcomer"
                              }`}
                  </h2>
                  <p className="quest-description">
                    {isQuestsLoading
                      ? "Checking your active quests, points, and badge shelf."
                      : questsState.error
                        ? questsState.error
                        : nextActiveQuest && !nextActiveQuest.canComplete
                          ? `Progress: ${nextActiveQuest.progress} / ${nextActiveQuest.targetValue} (+${nextActiveQuest.rewardPoints} pts)`
                          : questSummary
                            ? `${questSummary.totalPoints.toLocaleString("en-US")} pts earned · ${questSummary.badges} ${
                                questSummary.badges === 1 ? "badge" : "badges"
                              } collected.`
                            : "Join outings, host plans, and share memories to level up."}
                  </p>

                  <div className="quest-progress-heading">
                    <span>
                      {questSummary
                        ? `Progress to level ${questSummary.level + 1}`
                        : "Level progress"}
                    </span>
                    <strong>
                      {questSummary ? `${Math.round(levelPercent)}%` : "—"}
                    </strong>
                  </div>

                  <div
                    className="quest-progress-track"
                    role="progressbar"
                    aria-label="Quest level progress"
                    aria-valuenow={Math.round(levelPercent)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <span style={{ width: `${levelPercent}%` }} />
                  </div>

                  <div className="quest-footer">
                    <span>
                      {questSummary
                        ? `${questSummary.pointsToNextLevel} pts to level ${
                            questSummary.level + 1
                          }`
                        : "Earn points from quests"}
                    </span>
                    <Link to="/student/quests" className="quest-link">
                      {claimableCount > 0 ? "Claim reward →" : "Open quests →"}
                    </Link>
                  </div>
                </article>
              );
            })()}
          </section>

          {/* UPCOMING */}
          <section className="dashboard-section upcoming-section">
            <div className="dashboard-section-heading">
              <div>
                <span className="section-eyebrow">IT'S ALMOST TIME</span>
                <h2>Coming up next</h2>
              </div>
              <Link to="/student/outings" className="text-link">
                View my outings <span>→</span>
              </Link>
            </div>

            {upcomingLoading ? (
              <div className="dashboard-state-box" role="status">
                <span>Loading your upcoming plans...</span>
              </div>
            ) : hostedState.error && participatingState.error ? (
              <div className="dashboard-state-box dashboard-state-box--error" role="alert">
                <span>We couldn't load your upcoming outings right now.</span>
                <button
                  type="button"
                  className="dashboard-retry-button"
                  onClick={handleRetry}
                >
                  Retry
                </button>
              </div>
            ) : nextUpcomingItem ? (
              <div className="upcoming-strip">
                <div className="upcoming-date-block">
                  <strong>{formatMonthDay(nextUpcomingItem.outing.startAt).day}</strong>
                  <span>{formatMonthDay(nextUpcomingItem.outing.startAt).month}</span>
                </div>
                <div className="upcoming-details">
                  <span className="upcoming-tag">{nextUpcomingItem.tag}</span>
                  <h3>{nextUpcomingItem.outing.title}</h3>
                  <p>
                    {nextUpcomingItem.outing.interest.name} ·{" "}
                    {formatTimeOnly(nextUpcomingItem.outing.startAt)} ·{" "}
                    {nextUpcomingItem.outing.venue.generalArea ||
                      nextUpcomingItem.outing.venue.name}
                  </p>
                </div>
                <span className="upcoming-arrow">↗</span>
              </div>
            ) : (
              <div className="upcoming-strip">
                <div className="upcoming-date-block">
                  <strong>--</strong>
                  <span>SOON</span>
                </div>
                <div className="upcoming-details">
                  <span className="upcoming-tag">NO UPCOMING PLANS</span>
                  <h3>Nothing scheduled yet</h3>
                  <p>Host an outing or explore recommendations below.</p>
                </div>
              </div>
            )}
          </section>

          {/* RECOMMENDED */}
          <section className="dashboard-section recommended-section">
            <div className="dashboard-section-heading">
              <div>
                <span className="section-eyebrow">A FEW IDEAS FOR YOU</span>
                <h2>Outings picked for you</h2>
                <p className="recommended-subtitle">
                  A little inspiration for your next plan.
                </p>
              </div>
              <Link to="/student/discover" className="text-link">
                View all <span>→</span>
              </Link>
            </div>

            {isRecommendedLoading ? (
              <div className="dashboard-state-box" role="status">
                <span>Finding outings picked for you...</span>
              </div>
            ) : recommendedState.error ? (
              <div className="dashboard-state-box dashboard-state-box--error" role="alert">
                <span>{recommendedState.error}</span>
                <button
                  type="button"
                  className="dashboard-retry-button"
                  onClick={handleRetry}
                >
                  Retry
                </button>
              </div>
            ) : recommendations.length === 0 ? (
              <div className="dashboard-state-box">
                <span>
                  No recommended outings match your interests right now. Check back soon or host your own!
                </span>
              </div>
            ) : (
              <div className="recommended-grid">
                {recommendations.map((outing) => (
                  <Link
                    to={`/student/outings/${outing.id}`}
                    className="recommended-card-link"
                    key={outing.id}
                  >
                    <article className="recommended-card">
                      <div className="recommended-cover">
                        <img
                          src={getOutingCoverSrc(outing.imageUrl)}
                          alt={outing.title}
                          className="recommended-cover-image"
                          loading="lazy"
                          decoding="async"
                          onError={handleOutingImageError}
                        />
                        <span className="recommended-category">
                          {outing.interest.name}
                        </span>
                      </div>

                      <div className="recommended-card-body">
                        <h3>{outing.title}</h3>
                        <p className="recommended-date">
                          {formatCardDateTime(outing.startAt)}
                        </p>

                        <div className="recommended-card-footer">
                          <strong>{formatBudget(outing.budgetPerPerson)}</strong>
                          <span>
                            {outing.availablePlaces}{" "}
                            {outing.availablePlaces === 1 ? "seat" : "seats"} left
                          </span>
                        </div>
                      </div>
                    </article>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <footer className="dashboard-footer">
            <span>irl.</span>
            <p>Your real life is waiting. Go make it happen.</p>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default StudentHomePage;
