import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Calendar,
  CalendarCheck,
  CalendarClock,
  Clock,
  Compass,
  MapPin,
  Plus,
  Sparkles,
  Trophy,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import StudentSidebar from "../components/StudentSidebar";
import WorkspaceFooter from "../../../shared/components/WorkspaceFooter";
import {
  RecommendedOutingSkeleton,
  Skeleton,
} from "../../../shared/components/Skeleton";
import "../styles/student-home.css";
import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import {
  getHostedOutings,
  getOutingHistory,
  getParticipatingOutings,
  getRecommendedOutings,
} from "../../outings/services/outingService";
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
import PageThemeToggle from "../../../shared/theme/PageThemeToggle";

type StatTone = "pink" | "lavender" | "peach" | "burgundy";

interface StatCardItem {
  id: string;
  label: string;
  value: string;
  isLoading?: boolean;
  isTextValue?: boolean;
  period: string;
  note: string;
  actionLabel: string;
  to: string;
  icon: LucideIcon;
  tone: StatTone;
}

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

function formatMonthDay(isoDate: string): {
  day: string;
  month: string;
  weekday: string;
} {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return { day: "--", month: "---", weekday: "" };
  }

  return {
    day: String(date.getDate()).padStart(2, "0"),
    month: date
      .toLocaleDateString("en-US", { month: "short" })
      .toUpperCase(),
    weekday: date.toLocaleDateString("en-US", { weekday: "short" }),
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
  const userId = user?.id;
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

    async function loadRecommendations() {
      const [recResult] = await Promise.allSettled([getRecommendedOutings(1)]);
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

    }

    async function loadParticipation() {
      const [participatingResult] = await Promise.allSettled([getParticipatingOutings("accepted", 1)]);
      if (cancelled) return;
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

    }

    async function loadHosting() {
      const [hostedAllResult] = await Promise.allSettled([getHostedOutings("all", 1)]);
      if (cancelled) return;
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

    }

    async function loadHistory() {
      const [historyResult] = await Promise.allSettled([getOutingHistory(1)]);
      if (cancelled) return;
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

    }

    async function loadQuests() {
      const [questsResult] = await Promise.allSettled([getStudentQuests(userId!)]);
      if (cancelled) return;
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

    // Render each section as soon as its own reads finish. History pagination
    // and hosting follow-up reads must not hold recommendations or quests.
    queueMicrotask(() => {
      if (cancelled) return;
      void loadRecommendations();
      void loadParticipation();
      void loadHosting();
      void loadHistory();
      void loadQuests();
    });

    return () => {
      cancelled = true;
    };
  }, [authLoading, canLoadStudentData, userId, retryCount]);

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

  const questSummary = questsState.data?.summary ?? null;
  const studentRank = questSummary?.rank ?? null;

  const rankValue = isQuestsLoading
    ? "..."
    : questSummary
      ? studentRank !== null
        ? `#${studentRank}`
        : "Unranked"
      : "—";

  const rankPeriod = isQuestsLoading
    ? "LEADERBOARD"
    : questSummary
      ? studentRank !== null
        ? "LEADERBOARD"
        : "UNRANKED"
      : canLoadStudentData
        ? "UNAVAILABLE"
        : "LEADERBOARD";

  const rankNote = isQuestsLoading
    ? ""
    : questSummary
      ? studentRank !== null
        ? `${questSummary.totalPoints.toLocaleString("en-US")} quest pts · ${
            questSummary.completedQuests
          } ${questSummary.completedQuests === 1 ? "quest" : "quests"}`
        : "Complete a quest to join the board"
      : questsState.error
        ? "Couldn't load student rank"
        : "Complete quests to earn your rank";

  const stats: StatCardItem[] = [
    {
      id: "hosted",
      label: "Hosted outings",
      value: hostedValue,
      isLoading: isHostedLoading,
      period: "ALL TIME",
      note: "Outings you organized",
      actionLabel: "Open hosting",
      to: "/student/outings?tab=hosting",
      icon: CalendarCheck,
      tone: "pink",
    },
    {
      id: "joined",
      label: "Joined outings",
      value: joinedValue,
      isLoading: joinedLoading,
      period: joinedPeriod,
      note: "Memories made together",
      actionLabel: "Joined & requested",
      to: "/student/outings?tab=participating",
      icon: UsersRound,
      tone: "lavender",
    },
    {
      id: "upcoming",
      label: "Upcoming plans",
      value: upcomingValue,
      isLoading: upcomingLoading,
      period: "UPCOMING",
      note: "Your next adventures",
      actionLabel: "View schedule",
      to: "/student/outings",
      icon: CalendarClock,
      tone: "peach",
    },
    {
      id: "rank",
      label: "Student rank",
      value: rankValue,
      isLoading: isQuestsLoading,
      isTextValue: questSummary !== null && studentRank === null && !isQuestsLoading,
      period: rankPeriod,
      note: rankNote,
      actionLabel: "View quests & board",
      to: "/student/quests",
      icon: Trophy,
      tone: "burgundy",
    },
  ];

  const lastJoinedOuting =
    historyState.data?.lastJoined ?? participatingState.data?.nextUpcoming ?? null;
  const lastHostedOuting = hostedState.data?.lastHosted ?? null;

  const upcomingCandidates: Array<{
    outing: OutingSummary;
    tag: string;
    roleKind: "hosting" | "joined";
  }> = [];

  if (hostedState.data?.nextUpcoming) {
    upcomingCandidates.push({
      outing: hostedState.data.nextUpcoming,
      tag: "NEXT UP · HOSTING",
      roleKind: "hosting",
    });
  }

  if (participatingState.data?.nextUpcoming) {
    upcomingCandidates.push({
      outing: participatingState.data.nextUpcoming,
      tag: "NEXT UP · JOINED",
      roleKind: "joined",
    });
  }

  upcomingCandidates.sort(
    (a, b) =>
      new Date(a.outing.startAt).getTime() -
      new Date(b.outing.startAt).getTime(),
  );

  const nextUpcomingItem = upcomingCandidates[0] ?? null;
  const recommendations = recommendedState.data?.slice(0, 3) ?? [];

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
          (questSummary.pointsIntoLevel / Math.max(1, questSummary.levelSpan)) *
            100,
        ),
      )
    : 0;
  const ringDegrees = levelPercent * 3.6;

  return (
    <div className="student-home-layout">
      <StudentSidebar />

      <main className="student-home-main sh-main">
        <PageThemeToggle />
        <div className="student-dashboard sh-dashboard">
          {/* 1. HERO */}
          <section className="sh-hero" aria-label="Welcome hero">
            <div className="sh-hero-orb sh-hero-orb--one" aria-hidden="true" />
            <div className="sh-hero-orb sh-hero-orb--two" aria-hidden="true" />
            <div className="sh-hero-ring sh-hero-ring--one" aria-hidden="true" />
            <div className="sh-hero-ring sh-hero-ring--two" aria-hidden="true" />

            <div className="sh-hero-art" aria-hidden="true">
              <div className="sh-hero-art-glow" />
              <img
                src="/images/hands-community.webp"
                alt=""
                className="sh-hero-art-img"
              />
            </div>

            <div className="sh-hero-content">
              <span className="sh-hero-kicker sh-stagger sh-stagger--1">
                <Sparkles size={12} aria-hidden="true" />
                A LITTLE MORE LIFE, A LOT MORE IRL
              </span>

              <h1 className="sh-stagger sh-stagger--2">
                Welcome back, {user?.fullName?.split(" ")[0] || "there"}!
                <br />
                <em>Ready to make new memories?</em>
              </h1>

              <p className="sh-stagger sh-stagger--3">
                Your next favorite campus story might be one outing away.
                Find your people and make it happen.
              </p>

              <div className="sh-hero-actions sh-stagger sh-stagger--4">
                <Link to="/student/discover" className="sh-btn sh-btn--primary">
                  <span>Discover outings</span>
                  <ArrowUpRight size={16} className="sh-btn-arrow" aria-hidden="true" />
                </Link>

                <Link to="/student/outings/create" className="sh-btn sh-btn--secondary">
                  <Plus size={15} aria-hidden="true" />
                  <span>Host an outing</span>
                </Link>
              </div>
            </div>
          </section>

          {/* 2. COMING UP NEXT */}
          <section
            className="sh-section sh-upcoming-section sh-reveal sh-reveal--1"
            aria-labelledby="coming-up-heading"
          >
            <div className="sh-section-head">
              <div>
                <span className="section-eyebrow">IT'S ALMOST TIME</span>
                <h2 id="coming-up-heading">Coming up next</h2>
              </div>
              <Link to="/student/outings" className="sh-text-link">
                <span>View my outings</span>
                <ArrowRight size={14} className="sh-link-arrow" aria-hidden="true" />
              </Link>
            </div>

            {upcomingLoading ? (
              <div
                className="sh-upcoming-card sh-upcoming-card--skeleton"
                role="status"
                aria-label="Loading upcoming plans"
                aria-hidden="true"
              >
                <Skeleton width={76} height={84} radius={18} />
                <div className="sh-upcoming-body">
                  <div className="sh-upcoming-badges">
                    <Skeleton width={76} height={20} radius={999} />
                    <Skeleton width={68} height={20} radius={999} />
                  </div>
                  <Skeleton width="min(320px, 68%)" height={24} radius={10} />
                  <div className="sk-upcoming-meta">
                    <Skeleton width={92} height={11} radius={999} />
                    <Skeleton width={124} height={11} radius={999} />
                    <Skeleton width={84} height={11} radius={999} />
                  </div>
                </div>
                <div className="sh-upcoming-aside">
                  <Skeleton width={112} height={78} radius={16} />
                  <Skeleton width={108} height={30} radius={999} />
                </div>
              </div>
            ) : hostedState.error && participatingState.error ? (
              <div className="dashboard-state-box dashboard-state-box--error" role="alert">
                <span>We couldn&apos;t load your upcoming outings right now.</span>
                <button
                  type="button"
                  className="dashboard-retry-button"
                  onClick={handleRetry}
                >
                  Retry
                </button>
              </div>
            ) : nextUpcomingItem ? (
              (() => {
                const { day, month, weekday } = formatMonthDay(
                  nextUpcomingItem.outing.startAt,
                );
                const venueLabel =
                  nextUpcomingItem.outing.venue.generalArea ||
                  nextUpcomingItem.outing.venue.name;
                return (
                  <Link
                    to={`/student/outings/${nextUpcomingItem.outing.id}`}
                    className={`sh-upcoming-card sh-upcoming-card--${nextUpcomingItem.roleKind}`}
                  >
                    <div className="sh-upcoming-date" aria-hidden="true">
                      <span className="sh-upcoming-weekday">{weekday}</span>
                      <strong>{day}</strong>
                      <span className="sh-upcoming-month">{month}</span>
                    </div>

                    <div className="sh-upcoming-body">
                      <div className="sh-upcoming-badges">
                        <span className="sh-upcoming-tag">{nextUpcomingItem.tag}</span>
                        <span className="sh-upcoming-pill">
                          {nextUpcomingItem.outing.interest.name}
                        </span>
                      </div>

                      <h3>{nextUpcomingItem.outing.title}</h3>

                      <div className="sh-upcoming-meta">
                        <span>
                          <Calendar size={14} aria-hidden="true" />
                          {formatTimeOnly(nextUpcomingItem.outing.startAt)}
                        </span>
                        <span>
                          <MapPin size={14} aria-hidden="true" />
                          {venueLabel}
                        </span>
                        <span>
                          <UsersRound size={14} aria-hidden="true" />
                          {nextUpcomingItem.outing.availablePlaces}{" "}
                          {nextUpcomingItem.outing.availablePlaces === 1
                            ? "seat left"
                            : "seats left"}
                        </span>
                      </div>
                    </div>

                    <div className="sh-upcoming-aside">
                      <div className="sh-upcoming-thumb">
                        <img
                          src={getOutingCoverSrc(nextUpcomingItem.outing.imageUrl)}
                          alt=""
                          onError={handleOutingImageError}
                        />
                      </div>
                      <span className="sh-upcoming-cta">
                        <span>Open outing</span>
                        <ArrowUpRight size={17} className="sh-card-arrow" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                );
              })()
            ) : (
              <div className="sh-upcoming-empty">
                <div className="sh-empty-graphic" aria-hidden="true">
                  <svg viewBox="0 0 112 96" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <rect
                      x="10"
                      y="18"
                      width="68"
                      height="62"
                      rx="16"
                      fill="#FBF8EF"
                      stroke="#D75B91"
                      strokeOpacity="0.35"
                      strokeWidth="2"
                    />
                    <rect x="10" y="18" width="68" height="20" rx="12" fill="#F5B8D1" />
                    <circle cx="28" cy="18" r="4.5" fill="#351226" />
                    <circle cx="60" cy="18" r="4.5" fill="#351226" />
                    <path
                      d="M28 53H60M28 64H48"
                      stroke="#501333"
                      strokeOpacity="0.45"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <g transform="translate(66 36)">
                      <rect
                        width="38"
                        height="44"
                        rx="12"
                        fill="#DCD0EB"
                        stroke="#351226"
                        strokeOpacity="0.16"
                        strokeWidth="1.5"
                      />
                      <path
                        d="M19 12L21.8 18.2L28 21L21.8 23.8L19 30L16.2 23.8L10 21L16.2 18.2L19 12Z"
                        fill="#501333"
                      />
                    </g>
                  </svg>
                </div>

                <div className="sh-empty-copy">
                  <span className="sh-empty-pill">NO UPCOMING PLANS</span>
                  <h3>Nothing scheduled yet</h3>
                  <p>
                    Your calendar is wide open. Gather friends around a new plan
                    or browse outings happening across campus.
                  </p>
                </div>

                <div className="sh-empty-actions">
                  <Link to="/student/outings/create" className="sh-pill-btn sh-pill-btn--plum">
                    <Plus size={15} aria-hidden="true" />
                    <span>Host an outing</span>
                  </Link>
                  <Link to="/student/discover" className="sh-pill-btn sh-pill-btn--outline">
                    <Compass size={15} aria-hidden="true" />
                    <span>Explore outings</span>
                  </Link>
                </div>
              </div>
            )}
          </section>

          {/* 3. YOUR ACTIVITY CARDS */}
          <section
            className="sh-section sh-stats-section sh-reveal sh-reveal--2"
            aria-labelledby="activity-heading"
          >
            <div className="sh-section-head">
              <div>
                <span className="section-eyebrow">THE BIG PICTURE</span>
                <h2 id="activity-heading">Your activity</h2>
              </div>
            </div>

            <div className="sh-stats-grid">
              {stats.map((stat) => {
                const IconComponent = stat.icon;
                return (
                  <Link
                    key={stat.id}
                    to={stat.to}
                    className={`sh-stat-card sh-stat-card--${stat.tone}`}
                  >
                    <span className="sh-stat-accent" aria-hidden="true" />
                    <div className="sh-stat-top">
                      <span className="sh-stat-icon" aria-hidden="true">
                        <IconComponent size={20} strokeWidth={1.9} />
                      </span>
                      <span className="sh-stat-period">
                        {stat.isLoading ? <Skeleton width={64} height={10} radius={999} /> : stat.period}
                      </span>
                    </div>

                    <div className="sh-stat-main">
                      <strong
                        className={`sh-stat-value ${stat.isTextValue ? "sh-stat-value--text" : ""}`}
                      >
                        {stat.isLoading ? <Skeleton width={86} height={40} radius={12} /> : stat.value}
                      </strong>
                      <span className="sh-stat-label">{stat.label}</span>
                      <span className="sh-stat-note">
                        {stat.isLoading ? <Skeleton width={132} height={10} radius={999} /> : stat.note}
                      </span>
                    </div>

                    <span className="sh-stat-foot">
                      <span>{stat.actionLabel}</span>
                      <ArrowUpRight size={15} className="sh-card-arrow" aria-hidden="true" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* 4. LATEST ACTIVITY */}
          <section
            className="sh-section sh-latest-section sh-reveal sh-reveal--3"
            aria-labelledby="latest-activity-heading"
          >
            <div className="sh-section-head">
              <div>
                <span className="section-eyebrow">YOUR RECENT MOMENTS</span>
                <h2 id="latest-activity-heading">Latest activity</h2>
              </div>
              <Link to="/student/outings" className="sh-text-link">
                <span>See your outings</span>
                <ArrowRight size={14} className="sh-link-arrow" aria-hidden="true" />
              </Link>
            </div>

            <div className="sh-moments-grid">
              {joinedLoading ? (
                <div
                  className="sh-moment-card sh-moment-card--pink sh-moment-card--skeleton"
                  role="status"
                  aria-label="Loading recent outings"
                >
                  <div className="sh-moment-top" aria-hidden="true">
                    <Skeleton width={42} height={42} radius={14} />
                    <div className="sh-moment-tags">
                      <Skeleton width={108} height={10} radius={999} />
                      <Skeleton width={60} height={10} radius={999} />
                    </div>
                  </div>
                  <Skeleton width="68%" height={22} radius={8} aria-hidden="true" />
                  <Skeleton width="44%" height={11} radius={999} aria-hidden="true" />
                </div>
              ) : lastJoinedOuting && !(historyState.error && participatingState.error) ? (
                <Link
                  to={`/student/outings/${lastJoinedOuting.id}`}
                  className="sh-moment-card sh-moment-card--pink is-interactive"
                >
                  <div className="sh-moment-top">
                    <span className="sh-moment-icon sh-moment-icon--pink" aria-hidden="true">
                      <UsersRound size={20} strokeWidth={1.9} />
                    </span>
                    <div className="sh-moment-tags">
                      <span className="sh-moment-kicker">Last joined outing</span>
                      <time dateTime={lastJoinedOuting.startAt}>
                        {formatShortDate(lastJoinedOuting.startAt)}
                      </time>
                    </div>
                  </div>
                  <h3>{lastJoinedOuting.title}</h3>
                  <div className="sh-moment-bottom">
                    <span>
                      <MapPin size={13} aria-hidden="true" />
                      {lastJoinedOuting.venue.generalArea || lastJoinedOuting.venue.name}
                    </span>
                    <ArrowUpRight size={16} className="sh-card-arrow" aria-hidden="true" />
                  </div>
                </Link>
              ) : (
                <article className="sh-moment-card sh-moment-card--pink">
                  <div className="sh-moment-top">
                    <span className="sh-moment-icon sh-moment-icon--pink" aria-hidden="true">
                      <UsersRound size={20} strokeWidth={1.9} />
                    </span>
                    <div className="sh-moment-tags">
                      <span className="sh-moment-kicker">Last joined outing</span>
                      <span>—</span>
                    </div>
                  </div>
                  <h3>
                    {historyState.error && participatingState.error
                      ? "Couldn't load joined activity"
                      : "No joined outings yet"}
                  </h3>
                  <div className="sh-moment-bottom">
                    {!(historyState.error && participatingState.error) ? (
                      <Link to="/student/discover" className="sh-inline-cta">
                        <span>Browse campus outings</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    ) : (
                      <span>Check back once your outings load.</span>
                    )}
                  </div>
                </article>
              )}

              {isHostedLoading ? (
                <div
                  className="sh-moment-card sh-moment-card--lavender sh-moment-card--skeleton"
                  role="status"
                  aria-label="Loading hosted activity"
                >
                  <div className="sh-moment-top" aria-hidden="true">
                    <Skeleton width={42} height={42} radius={14} />
                    <div className="sh-moment-tags">
                      <Skeleton width={108} height={10} radius={999} />
                      <Skeleton width={60} height={10} radius={999} />
                    </div>
                  </div>
                  <Skeleton width="62%" height={22} radius={8} aria-hidden="true" />
                  <Skeleton width="40%" height={11} radius={999} aria-hidden="true" />
                </div>
              ) : lastHostedOuting && !hostedState.error ? (
                <Link
                  to={`/student/outings/${lastHostedOuting.id}`}
                  className="sh-moment-card sh-moment-card--lavender is-interactive"
                >
                  <div className="sh-moment-top">
                    <span className="sh-moment-icon sh-moment-icon--lavender" aria-hidden="true">
                      <CalendarCheck size={20} strokeWidth={1.9} />
                    </span>
                    <div className="sh-moment-tags">
                      <span className="sh-moment-kicker">Last hosted outing</span>
                      <time dateTime={lastHostedOuting.startAt}>
                        {formatShortDate(lastHostedOuting.startAt)}
                      </time>
                    </div>
                  </div>
                  <h3>{lastHostedOuting.title}</h3>
                  <div className="sh-moment-bottom">
                    <span>
                      <MapPin size={13} aria-hidden="true" />
                      {lastHostedOuting.venue.generalArea || lastHostedOuting.venue.name}
                    </span>
                    <ArrowUpRight size={16} className="sh-card-arrow" aria-hidden="true" />
                  </div>
                </Link>
              ) : (
                <article className="sh-moment-card sh-moment-card--lavender">
                  <div className="sh-moment-top">
                    <span className="sh-moment-icon sh-moment-icon--lavender" aria-hidden="true">
                      <CalendarCheck size={20} strokeWidth={1.9} />
                    </span>
                    <div className="sh-moment-tags">
                      <span className="sh-moment-kicker">Last hosted outing</span>
                      <span>—</span>
                    </div>
                  </div>
                  <h3>
                    {hostedState.error
                      ? "Couldn't load hosted activity"
                      : "No hosted outings yet"}
                  </h3>
                  <div className="sh-moment-bottom">
                    {!hostedState.error ? (
                      <Link to="/student/outings/create" className="sh-inline-cta">
                        <span>Start your first plan</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    ) : (
                      <span>Check back once your outings load.</span>
                    )}
                  </div>
                </article>
              )}
            </div>
          </section>

          {/* 5. QUESTS & BADGES */}
          <section
            className="sh-section sh-quests-section sh-reveal sh-reveal--4"
            aria-labelledby="quests-heading"
          >
            <div className="sh-section-head">
              <div>
                <span className="section-eyebrow">QUESTS</span>
                <h2 id="quests-heading">Quests &amp; badges</h2>
              </div>
              <Link to="/student/quests" className="sh-text-link">
                <span>{claimableCount > 0 ? "Claim rewards" : "Open quests"}</span>
                <ArrowRight size={14} className="sh-link-arrow" aria-hidden="true" />
              </Link>
            </div>

            <article className="sh-quests-banner">
              <div className="sh-quests-glow sh-quests-glow--one" aria-hidden="true" />
              <div className="sh-quests-glow sh-quests-glow--two" aria-hidden="true" />

              <div className="sh-quests-copy">
                <div className="sh-quests-pills">
                  <span className="sh-quest-overline-pill">
                    <Sparkles size={12} aria-hidden="true" />
                    {questSummary
                      ? `LEVEL ${questSummary.level} · ${questSummary.levelTitle.toUpperCase()}`
                      : "QUESTS & BADGES"}
                  </span>

                  {!isQuestsLoading && questSummary && (
                    <span className="sh-quest-chip">
                      <Trophy size={12} aria-hidden="true" />
                      {questSummary.rank !== null
                        ? `Rank #${questSummary.rank}`
                        : "Unranked"}
                    </span>
                  )}

                  {!isQuestsLoading && questSummary && (
                    <span className="sh-quest-chip sh-quest-chip--lavender">
                      <Award size={12} aria-hidden="true" />
                      {questSummary.badges}{" "}
                      {questSummary.badges === 1 ? "badge" : "badges"}
                    </span>
                  )}
                </div>

                <h3>
                  {isQuestsLoading
                    ? <Skeleton onDark width={220} height={30} radius={10} />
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
                </h3>

                <p className="sh-quests-desc">
                  {isQuestsLoading
                    ? <Skeleton onDark width="min(360px, 72%)" height={12} radius={999} />
                    : questsState.error
                      ? questsState.error
                      : nextActiveQuest && !nextActiveQuest.canComplete
                        ? `Active quest progress: ${nextActiveQuest.progress} / ${nextActiveQuest.targetValue} (+${nextActiveQuest.rewardPoints} pts reward)`
                        : questSummary
                          ? `${questSummary.totalPoints.toLocaleString("en-US")} total points · ${
                              questSummary.completedQuests
                            } ${
                              questSummary.completedQuests === 1
                                ? "quest"
                                : "quests"
                            } completed.`
                          : "Join outings, host plans, and share memories to level up."}
                </p>

                <div className="sh-quests-progress-wrap">
                  <div className="sh-quests-progress-head">
                    <span>
                      {questSummary
                        ? `Progress to level ${questSummary.level + 1}`
                        : "Level progress"}
                    </span>
                    <strong>
                      {isQuestsLoading
                        ? <Skeleton onDark width={34} height={12} radius={999} />
                        : questSummary
                          ? `${Math.round(levelPercent)}%`
                          : "—"}
                    </strong>
                  </div>

                  <div
                    className="sh-quests-track"
                    role="progressbar"
                    aria-label="Quest level progress"
                    aria-valuenow={Math.round(levelPercent)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <span style={{ width: `${levelPercent}%` }} />
                  </div>

                  <div className="sh-quests-progress-foot">
                    <span>
                      {questSummary
                        ? `${questSummary.pointsToNextLevel} pts to level ${
                            questSummary.level + 1
                          }`
                        : "Earn points from quests"}
                    </span>
                    {questSummary && (
                      <span>
                        {questSummary.totalPoints.toLocaleString("en-US")} pts earned
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="sh-quests-visual">
                <div
                  className="sh-level-ring"
                  style={{
                    background: `conic-gradient(#f5b8d1 ${ringDegrees}deg, rgba(255, 244, 222, 0.14) 0deg)`,
                  }}
                  aria-hidden="true"
                >
                  <div className="sh-level-ring-inner">
                    <span>LEVEL</span>
                    {isQuestsLoading ? (
                      <>
                        <Skeleton onDark width={38} height={28} radius={8} />
                        <Skeleton onDark width={62} height={10} radius={999} />
                      </>
                    ) : (
                      <>
                        <strong>{questSummary?.level ?? 1}</strong>
                        <small>{questSummary?.levelTitle ?? "Newcomer"}</small>
                      </>
                    )}
                  </div>
                </div>

                <Link to="/student/quests" className="sh-quests-cta">
                  <span>{claimableCount > 0 ? "Claim reward" : "Open quests"}</span>
                  <ArrowRight size={16} className="sh-btn-arrow" aria-hidden="true" />
                </Link>
              </div>
            </article>
          </section>

          {/* 6. OUTINGS PICKED FOR YOU */}
          <section
            className="sh-section sh-recommended-section sh-reveal sh-reveal--5"
            aria-labelledby="recommended-heading"
          >
            <div className="sh-section-head">
              <div>
                <span className="section-eyebrow">A FEW IDEAS FOR YOU</span>
                <h2 id="recommended-heading">Outings picked for you</h2>
                <p className="sh-section-sub">
                  A little inspiration for your next plan.
                </p>
              </div>
              <Link to="/student/discover" className="sh-text-link">
                <span>View all</span>
                <ArrowRight size={14} className="sh-link-arrow" aria-hidden="true" />
              </Link>
            </div>

            {isRecommendedLoading ? (
              <div className="sh-recommended-grid" role="status" aria-label="Finding outings picked for you">
                {[0, 1, 2].map((index) => (
                  <RecommendedOutingSkeleton key={index} />
                ))}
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
              <div className="sh-recommended-empty">
                <div className="sh-rec-empty-badge" aria-hidden="true">
                  <Compass size={26} strokeWidth={1.7} />
                </div>
                <div className="sh-empty-copy">
                  <h3>No matches on your radar yet</h3>
                  <p>
                    No recommended outings match your interests right now. Check
                    back soon or host your own!
                  </p>
                </div>
                <div className="sh-empty-actions">
                  <Link to="/student/discover" className="sh-pill-btn sh-pill-btn--plum">
                    <Compass size={15} aria-hidden="true" />
                    <span>Explore all outings</span>
                  </Link>
                  <Link to="/student/outings/create" className="sh-pill-btn sh-pill-btn--outline">
                    <Plus size={15} aria-hidden="true" />
                    <span>Host an outing</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="sh-recommended-grid">
                {recommendations.map((outing, index) => (
                  <Link
                    to={`/student/outings/${outing.id}`}
                    className={`sh-rec-card sh-rec-card--${index % 3}`}
                    key={outing.id}
                  >
                    <div className="sh-rec-cover">
                      <img
                        src={getOutingCoverSrc(outing.imageUrl)}
                        alt={outing.title}
                        className="sh-rec-cover-img"
                        onError={handleOutingImageError}
                      />
                      <span className="sh-rec-category">{outing.interest.name}</span>
                      <span className="sh-rec-seats">
                        {outing.availablePlaces}{" "}
                        {outing.availablePlaces === 1 ? "seat left" : "seats left"}
                      </span>
                    </div>

                    <div className="sh-rec-body">
                      <h3>{outing.title}</h3>

                      <div className="sh-rec-meta">
                        <span>
                          <Clock size={13} aria-hidden="true" />
                          {formatCardDateTime(outing.startAt)}
                        </span>
                        <span>
                          <MapPin size={13} aria-hidden="true" />
                          {outing.venue.generalArea || outing.venue.name}
                        </span>
                      </div>

                      <div className="sh-rec-foot">
                        <span className="sh-rec-budget">
                          {formatBudget(outing.budgetPerPerson)}
                        </span>
                        <span className="sh-rec-more">
                          <span>View outing</span>
                          <ArrowRight size={14} className="sh-link-arrow" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* 7. FOOTER */}
          <WorkspaceFooter
            className="irl-workspace-footer--student"
            tagline="Your real life is waiting. Go make it happen."
          />
        </div>
      </main>
    </div>
  );
}

export default StudentHomePage;
