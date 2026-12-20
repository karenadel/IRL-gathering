import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  CalendarCheck,
  Check,
  Clock,
  Compass,
  Crown,
  Flame,
  Images,
  Medal,
  MessageCircle,
  PartyPopper,
  PenLine,
  Sparkles,
  Star,
  Trophy,
  type LucideIcon,
} from "lucide-react";

import StudentPageShell from "../../student-home/components/StudentPageShell";
import WorkspaceFooter from "../../../shared/components/WorkspaceFooter";
import {
  LeaderboardSkeleton,
  QuestCardSkeleton,
  Skeleton,
} from "../../../shared/components/Skeleton";
import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { getInitials } from "../../../shared/utils/initials";
import {
  completeQuest,
  getEarnedBadges,
  getQuestLeaderboard,
  getStudentQuests,
  type EarnedBadge,
  type LeaderboardRow,
  type QuestBadge,
  type QuestSummary,
  type QuestType,
  type StudentQuest,
} from "../api/quests.api";
import "./quests.css";

interface QuestTypeMeta {
  label: string;
  progressLabel: string;
  icon: LucideIcon;
  tone: "berry" | "sun" | "mint" | "sky" | "lilac" | "peach";
}

const QUEST_META: Record<QuestType, QuestTypeMeta> = {
  outings_attended: {
    label: "Attend outings",
    progressLabel: "attended",
    icon: CalendarCheck,
    tone: "berry",
  },
  outings_hosted: {
    label: "Host outings",
    progressLabel: "hosted",
    icon: PartyPopper,
    tone: "sun",
  },
  reviews_written: {
    label: "Write reviews",
    progressLabel: "reviews",
    icon: PenLine,
    tone: "mint",
  },
  memories_shared: {
    label: "Share memories",
    progressLabel: "outings with a memory",
    icon: Images,
    tone: "lilac",
  },
  comments_written: {
    label: "Spread kindness",
    progressLabel: "memories commented on",
    icon: MessageCircle,
    tone: "sky",
  },
  interests_explored: {
    label: "Explore interests",
    progressLabel: "interests tried",
    icon: Compass,
    tone: "peach",
  },
};

interface ConfettiPiece {
  id: number;
  left: number;
  delay: number;
  duration: number;
  color: string;
  rotate: number;
  round: boolean;
}

const CONFETTI_COLORS = [
  "#f6cf72",
  "#f4a9c1",
  "#c9b5e0",
  "#9fd9bd",
  "#a9c8ff",
  "#f3b58d",
  "#ff8fb8",
];

function makeConfetti(): ConfettiPiece[] {
  return Array.from({ length: 42 }, (_, index) => ({
    id: index,
    left: Math.random() * 100,
    delay: Math.random() * 260,
    duration: 1300 + Math.random() * 900,
    color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
    rotate: Math.random() * 360,
    round: index % 3 === 0,
  }));
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function formatPoints(value: number): string {
  return value.toLocaleString("en-US");
}

function deadlineLabel(isoDate: string): { text: string; urgent: boolean } {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return { text: "Dates TBA", urgent: false };

  const diffMs = date.getTime() - Date.now();
  if (diffMs <= 0) {
    const daysAgo = Math.floor(Math.abs(diffMs) / 86_400_000);
    return {
      text: daysAgo <= 0 ? "Just ended" : `Ended ${daysAgo}d ago`,
      urgent: false,
    };
  }

  const hours = Math.ceil(diffMs / 3_600_000);
  if (hours <= 24) return { text: `Ends in ${hours}h`, urgent: true };
  if (hours <= 48) return { text: "Ends tomorrow", urgent: true };

  const days = Math.ceil(hours / 24);
  if (days <= 14) return { text: `Ends in ${days} days`, urgent: days <= 3 };

  return {
    text: `Ends ${date.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
    })}`,
    urgent: false,
  };
}

type QuestsTab = "quests" | "badges" | "leaderboard";

function tierLabel(tier: EarnedBadge["tier"]): string {
  return tier.charAt(0).toUpperCase() + tier.slice(1);
}

function StudentQuestsPage() {
  const { user } = useAuth();
  const userId = user?.id;
  const firstName = user?.fullName?.trim().split(/\s+/)[0] ?? "friend";

  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const requestedQuestId = searchParams.get("questId");
  const activeTab: QuestsTab = requestedTab === "quests" || requestedTab === "badges" ? requestedTab : "leaderboard";
  const setActiveTab = (tab: QuestsTab) => setSearchParams(previous => {
    const next = new URLSearchParams(previous);
    next.set("tab", tab);
    if (tab !== "quests") next.delete("questId");
    return next;
  }, { replace: true });
  const [quests, setQuests] = useState<StudentQuest[]>([]);
  const [badges, setBadges] = useState<EarnedBadge[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [summary, setSummary] = useState<QuestSummary | null>(null);
  const [myRank, setMyRank] = useState<LeaderboardRow | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [confetti, setConfetti] = useState<ConfettiPiece[] | null>(null);
  const [collapsedPaths, setCollapsedPaths] = useState<QuestType[]>(() => Object.keys(QUEST_META) as QuestType[]);

  useEffect(() => {
    if (isLoading || activeTab !== "quests" || !requestedQuestId) return;
    const quest = quests.find(item => item.id === requestedQuestId);
    if (!quest) return;
    let scrollFrame = 0;
    const expandFrame = window.requestAnimationFrame(() => {
      setCollapsedPaths(current => current.filter(type => type !== quest.questType));
      scrollFrame = window.requestAnimationFrame(() => {
        document.getElementById(`quest-level-${quest.id}`)?.scrollIntoView({
          block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        });
      });
    });
    return () => { window.cancelAnimationFrame(expandFrame); window.cancelAnimationFrame(scrollFrame); };
  }, [requestedQuestId, activeTab, isLoading, quests]);

  const load = useCallback(async () => {
    if (!userId) return;
    setIsLoading(true);
    setError(null);
    try {
      const [nextQuests, nextBadges, nextLeaderboard] = await Promise.all([
        getStudentQuests(userId),
        getEarnedBadges(userId),
        getQuestLeaderboard(),
      ]);
      setQuests(nextQuests.quests);
      setSummary(nextQuests.summary);
      setBadges(nextBadges);
      setLeaderboard(nextLeaderboard.leaderboard);
      setMyRank(nextLeaderboard.me);
    } catch (caught) {
      setError(getApiError(caught).message);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    // Defer the first state update so the effect only schedules the fetch.
    queueMicrotask(() => void load());
  }, [load]);

  useEffect(
    () => () => {
      setConfetti(null);
    },
    [],
  );

  async function claim(quest: StudentQuest) {
    if (completingId) return;
    setCompletingId(quest.id);
    setError(null);
    setNotice(null);
    try {
      const completion = await completeQuest(quest.id);
      setConfetti(makeConfetti());
      window.setTimeout(() => setConfetti(null), 2300);
      setNotice(
        `Quest complete! +${formatPoints(completion.rewardPoints)} points${
          completion.badge ? ` and the “${completion.badge.name}” badge` : ""
        }.`,
      );
      await load();
    } catch (caught) {
      setError(getApiError(caught).message);
    } finally {
      setCompletingId(null);
    }
  }

  // Quests keep independent rewards and completion records. Grouping by the
  // counted activity presents their increasing targets as one visible path.
  const paths = useMemo(() => {
    const byType = new Map<QuestType, StudentQuest[]>();
    for (const quest of quests) {
      const milestones = byType.get(quest.questType) ?? [];
      milestones.push(quest);
      byType.set(quest.questType, milestones);
    }
    return Array.from(byType, ([type, milestones]) => ({
      type,
      milestones: milestones.sort((a, b) => a.targetValue - b.targetValue),
    })).sort((a, b) => {
      const ready = (path: { milestones: StudentQuest[] }) =>
        path.milestones.some((quest) => quest.canComplete) ? 1 : 0;
      return ready(b) - ready(a);
    });
  }, [quests]);

  const badgeTeasers = useMemo(() => {
    const earned = new Set(badges.map((badge) => badge.id));
    const teasers = new Map<string, { badge: QuestBadge; questName: string }>();
    for (const quest of quests) {
      if (!quest.badge || quest.completed || earned.has(quest.badge.id)) continue;
      if (!teasers.has(quest.badge.id)) {
        teasers.set(quest.badge.id, {
          badge: quest.badge,
          questName: quest.name,
        });
      }
    }
    return Array.from(teasers.values());
  }, [badges, quests]);

  const topThree = leaderboard.slice(0, 3);
  const podiumOrder = [topThree[1], topThree[0], topThree[2]].filter(
    (row): row is LeaderboardRow => Boolean(row),
  );
  const restOfBoard = leaderboard.slice(3);
  const myId = user?.id ?? "";
  const meIsOnBoard =
    Boolean(myRank) &&
    leaderboard.some((row) => row.student.id === myRank?.student.id);
  const ringPercent = summary
    ? clampPercent((summary.pointsIntoLevel / Math.max(1, summary.levelSpan)) * 100)
    : 0;
  const ringDegrees = ringPercent * 3.6;

  return (
    <StudentPageShell className="quests-page" hideFooter>
      {confetti ? (
        <div className="quests-confetti" aria-hidden="true">
          {confetti.map((piece) => (
            <i
              key={piece.id}
              className={`quests-confetti__piece ${
                piece.round ? "quests-confetti__piece--round" : ""
              }`}
              style={{
                left: `${piece.left}%`,
                background: piece.color,
                animationDelay: `${piece.delay}ms`,
                animationDuration: `${piece.duration}ms`,
                transform: `rotate(${piece.rotate}deg)`,
              }}
            />
          ))}
        </div>
      ) : null}

      <section className="sp-hero sp-hero--dark quests-hero">
        <span className="sp-hero__sun" aria-hidden="true" />
        <div className="quests-hero__copy">
          <span className="sp-eyebrow">
            <Sparkles size={13} aria-hidden="true" />
            Quest arcade
          </span>
          <h1 className="sp-title">
            {firstName}, you&apos;re
            <br />
            <em>on a roll.</em>
          </h1>


          {summary ? (
            <div className="quests-hero__pills">
              <span className="quests-dark-pill">
                <Trophy size={13} aria-hidden="true" />
                {summary.completedQuests} quests completed
              </span>
              <span className="quests-dark-pill">
                <Medal size={13} aria-hidden="true" />
                {summary.badges} badges
              </span>
              <span className="quests-dark-pill">
                <Flame size={13} aria-hidden="true" />
                {summary.rank === null
                  ? "Unranked so far"
                  : `Rank #${summary.rank}`}
              </span>
            </div>
          ) : null}
        </div>

        {summary ? (
          <div className="quests-level-card">
            <div
              className="quests-ring"
              style={{
                background: `conic-gradient(#f6cf72 ${ringDegrees}deg, rgba(255, 255, 255, 0.16) 0deg)`,
              }}
              role="img"
              aria-label={`Level ${summary.level} progress: ${Math.round(
                ringPercent,
              )} percent toward level ${summary.level + 1}`}
            >
              <div className="quests-ring__inner">
                <span>LEVEL</span>
                <strong>{summary.level}</strong>
                <small>{summary.levelTitle}</small>
              </div>
            </div>
            <div className="quests-level-card__copy">
              <strong>{formatPoints(summary.totalPoints)} points</strong>
              <span>
                {summary.pointsToNextLevel} more to level {summary.level + 1}
              </span>
            </div>
          </div>
        ) : (
          <div className="quests-hero__badge" aria-hidden="true">
            <Trophy size={44} strokeWidth={1.4} />
            <span>level up</span>
          </div>
        )}
      </section>

      {error ? (
        <div className="quests-alert quests-alert--error" role="alert">
          <div>
            <strong>Something got in the way</strong>
            <p>{error}</p>
          </div>
          <button
            type="button"
            className="sp-button sp-button--ghost"
            onClick={() => void load()}
          >
            Try again
          </button>
        </div>
      ) : null}

      {notice ? (
        <div className="quests-alert quests-alert--success" role="status">
          <div className="quests-alert__win">
            <span className="quests-alert__icon" aria-hidden="true">
              <PartyPopper size={18} />
            </span>
            <div>
              <strong>Reward unlocked</strong>
              <p>{notice}</p>
            </div>
          </div>
          <button
            type="button"
            className="sp-button sp-button--ghost"
            onClick={() => setNotice(null)}
          >
            Nice!
          </button>
        </div>
      ) : null}

      {isLoading && quests.length === 0 ? (
        <div role="status" aria-label="Loading quests">
          {activeTab === "quests" ? (
            <div className="quests-grid">
              {[0, 1, 2].map((index) => (
                <QuestCardSkeleton key={index} />
              ))}
            </div>
          ) : activeTab === "badges" ? (
            <div className="quests-badge-grid">
              {[0, 1, 2].map((index) => (
                <div className="qbadge" key={index} aria-hidden="true">
                  <Skeleton width={62} height={62} radius={999} />
                  <div className="qbadge__copy sk-qbadge-copy">
                    <Skeleton width={72} height={9} radius={999} />
                    <Skeleton width="68%" height={16} radius={6} />
                    <Skeleton width="92%" height={10} radius={999} />
                    <Skeleton width={104} height={9} radius={999} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <LeaderboardSkeleton />
          )}
        </div>
      ) : (
        <>
          <div className="quests-tabs-bar">
            <div className="sp-tabs" role="tablist" aria-label="Quest arcade sections">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "leaderboard"}
                className={`sp-tab ${activeTab === "leaderboard" ? "is-active" : ""}`}
                onClick={() => setActiveTab("leaderboard")}
              >
                <Trophy size={14} aria-hidden="true" />
                Leaderboard
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "quests"}
                className={`sp-tab ${activeTab === "quests" ? "is-active" : ""}`}
                onClick={() => setActiveTab("quests")}
              >
                <Sparkles size={14} aria-hidden="true" />
                Quests
                <span className="sp-tab__count">{quests.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "badges"}
                className={`sp-tab ${activeTab === "badges" ? "is-active" : ""}`}
                onClick={() => setActiveTab("badges")}
              >
                <Medal size={14} aria-hidden="true" />
                Badges
                <span className="sp-tab__count">{badges.length}</span>
              </button>
            </div>
          </div>

          {activeTab === "quests" ? (
          <section className="sp-section" aria-labelledby="quests-heading">
            <div className="sp-section__head">
              <div>
                <span className="sp-eyebrow">Pick your next adventure</span>
                <h2 id="quests-heading" className="quest-paths__title">Level up your quests</h2>
              </div>
            </div>

            {paths.length === 0 ? (
              <div className="sp-state">
                <span className="sp-state__emoji" aria-hidden="true">🗺️</span>
                <strong>No quest paths running right now</strong>
                <span>New milestones will appear here when they launch.</span>
              </div>
            ) : (
              <div className="quest-paths">
                {[0, 1].map((column) => (
                  <div className="quest-paths__column" key={column}>
                  {paths.filter((_, index) => index % 2 === column).map(({ type, milestones }) => {
                  const meta = QUEST_META[type];
                  const Icon = meta.icon;
                  const claimed = milestones.filter((quest) => quest.completed).length;
                  const next = milestones.find((quest) => !quest.completed && quest.state === "active");
                  return (
                     <article key={type} className={`quest-path quest-path--${meta.tone}`}
                       style={{ order: paths.findIndex((path) => path.type === type) }}>
                      <header className="quest-path__header">
                         <span className="quest-path__icon" aria-hidden="true">
                           <Icon size={25} aria-hidden="true" />
                         </span>
                        <div>
                          <span className="sp-eyebrow">Quest path</span>
                          <h3>
                            <button type="button" className="quest-path__toggle"
                              aria-label={`${collapsedPaths.includes(type) ? "Show" : "Hide"} ${meta.label} levels`}
                              aria-expanded={!collapsedPaths.includes(type)}
                              aria-controls={`quest-path-levels-${type}`}
                              onClick={() => setCollapsedPaths((current) =>
                                current.includes(type) ? current.filter((item) => item !== type) : [...current, type])}>
                              {meta.label}
                            </button>
                          </h3>
                          <p>{next
                            ? `Level ${milestones.indexOf(next) + 1} · ${next.progress} of ${next.targetValue} ${meta.progressLabel}`
                            : `${claimed} of ${milestones.length} levels claimed`}</p>
                        </div>
                        <span className="quest-path__count">{claimed}/{milestones.length} levels</span>
                      </header>
                       <ol id={`quest-path-levels-${type}`} className="quest-path__levels" hidden={collapsedPaths.includes(type)}>
                        {milestones.map((quest, index) => {
                          const deadline = deadlineLabel(quest.endAt);
                          const status = quest.completed ? "claimed"
                            : quest.canComplete ? "ready"
                            : quest.state === "ended" ? "ended" : "in-progress";
                          const busy = completingId === quest.id;
                          const current = quest.id === next?.id;
                          return (
                            <li key={quest.id} id={`quest-level-${quest.id}`} className={`quest-level quest-level--${status}`}>
                              <span className="quest-level__number" aria-label={`Level ${index + 1}`}>
                                {quest.completed ? <Check size={17} aria-hidden="true" /> : index + 1}
                              </span>
                              <div className="quest-level__body">
                                <div className="quest-level__top">
                                  <div>
                                    <span className="quest-level__eyebrow">Level {index + 1} · {quest.targetValue} {meta.progressLabel}</span>
                                    <h4>{quest.name}</h4>
                                  </div>
                                  <span className="quest-level__points">+{formatPoints(quest.rewardPoints)} pts</span>
                                </div>
                                {(current || quest.canComplete) && quest.description ? (
                                  <p className="quest-level__description">{quest.description}</p>
                                ) : quest.description ? (
                                  <details className="quest-level__details">
                                    <summary>What counts for this level?</summary>
                                    <p>{quest.description}</p>
                                  </details>
                                ) : null}
                                <div className="quest-level__progress-label">
                                  <span>{quest.progress} / {quest.targetValue}</span>
                                  <span>{status === "claimed" ? "Reward claimed" :
                                    status === "ready" ? "Ready to claim" :
                                    status === "ended" ? "Quest ended" : "In progress"}</span>
                                </div>
                                <div className="quest-level__progress" role="progressbar"
                                  aria-label={`${quest.name} progress`} aria-valuemin={0}
                                  aria-valuemax={quest.targetValue}
                                  aria-valuenow={Math.min(quest.progress, quest.targetValue)}>
                                  <span style={{ width: `${clampPercent(quest.progress / Math.max(1,quest.targetValue) * 100)}%` }} />
                                </div>
                                <div className="quest-level__footer">
                                  <span className="quest-level__meta">
                                    {quest.badge ? <><Medal size={14} aria-hidden="true" /> {quest.badge.name}</> : null}
                                    <Clock size={13} aria-hidden="true" /> {deadline.text}
                                  </span>
                                  <button type="button" className={`sp-button ${quest.canComplete ? "sp-button--sun" : "sp-button--ghost"}`}
                                    disabled={!quest.canComplete || busy || Boolean(completingId)}
                                    onClick={() => void claim(quest)}>
                                    {quest.completed ? "Claimed" : busy ? "Claiming…" :
                                      quest.canComplete ? <>Claim level {index + 1} <ArrowRight size={15} aria-hidden="true" /></> :
                                      quest.state === "ended" ? "Ended" : "Keep going"}
                                  </button>
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    </article>
                  );
                  })}
                  </div>
                ))}
              </div>
            )}
          </section>
          ) : null}

          {activeTab === "badges" ? (
          <section className="sp-section" aria-labelledby="badges-heading">
            <div className="sp-section__head">
              <div>
                <span className="sp-eyebrow">Trophy shelf</span>
                <h2 id="badges-heading" className="sp-section__title">
                  Your badges
                </h2>
              </div>
              <span className="sp-section__hint">
                {badges.length === 0
                  ? "Your first medal is waiting."
                  : `${badges.length} collected so far.`}
              </span>
            </div>

            {badges.length === 0 ? (
              <div className="sp-state sp-state--compact">
                <span className="sp-state__emoji" aria-hidden="true">
                  🏅
                </span>
                <strong>No badges on the shelf yet</strong>
                <span>
                  Finish a quest that awards a badge and it will be pinned here
                  forever.
                </span>
              </div>
            ) : (
              <div className="quests-badge-grid">
                {badges.map((badge) => (
                  <article
                    key={badge.id}
                    className={`qbadge qbadge--${badge.tier}`}
                  >
                    <div className="qbadge__medal" aria-hidden="true">
                      <span className="qbadge__fallback">
                        <Star size={24} />
                      </span>
                      {badge.imageUrl ? (
                        <img
                          src={badge.imageUrl}
                          alt=""
                          onError={(event) => {
                            event.currentTarget.style.display = "none";
                          }}
                        />
                      ) : null}
                    </div>
                    <div className="qbadge__copy">
                      <span className="qbadge__tier">
                        {tierLabel(badge.tier)} badge
                      </span>
                      <strong>{badge.name}</strong>
                      {badge.description ? (
                        <p>{badge.description}</p>
                      ) : (
                        <p>Earned for “{badge.questName}”.</p>
                      )}
                      <span className="qbadge__date">
                        Earned{" "}
                        {new Date(badge.earnedAt).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {badgeTeasers.length > 0 ? (
              <div className="quests-teasers">
                <span className="quests-teasers__label">
                  <Sparkles size={13} aria-hidden="true" /> Next up for grabs
                </span>
                <div className="quests-teasers__row">
                  {badgeTeasers.map(({ badge, questName }) => (
                    <div key={badge.id} className="qteaser">
                      <span className="qteaser__medal" aria-hidden="true">
                        <Medal size={18} />
                      </span>
                      <div>
                        <strong>{badge.name}</strong>
                        <span>Complete “{questName}” to earn it</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
          ) : null}

          {activeTab === "leaderboard" ? (
          <section className="sp-section" aria-labelledby="leaderboard-heading">
            <div className="sp-section__head">
              <div>
                <span className="sp-eyebrow">Hall of fame</span>
                <h2 id="leaderboard-heading" className="sp-section__title">
                  Leaderboard
                </h2>
              </div>
              <span className="sp-section__hint">
                Top 20 students by quest points.
              </span>
            </div>

            {leaderboard.length === 0 ? (
              <div className="sp-state sp-state--compact">
                <span className="sp-state__emoji" aria-hidden="true">
                  🏆
                </span>
                <strong>No one on the board yet</strong>
                <span>
                  Complete your first quest and you could be the very first name
                  up here.
                </span>
              </div>
            ) : (
              <>
                <div className="podium" aria-label="Top three students">
                  {podiumOrder.map((row) => {
                    const isMe =
                      row.student.id === myId ||
                      row.student.id === myRank?.student.id;
                    return (
                      <article
                        key={row.student.id}
                        className={`podium-card podium-card--${row.rank} ${
                          isMe ? "is-me" : ""
                        }`}
                      >
                        <div className="podium-card__crown" aria-hidden="true">
                          {row.rank === 1 ? (
                            <Crown size={28} strokeWidth={1.6} />
                          ) : (
                            <span>#{row.rank}</span>
                          )}
                        </div>
                        <span className="podium-card__avatar" aria-hidden="true">
                          {row.student.profilePhotoUrl ? (
                            <img src={row.student.profilePhotoUrl} alt="" />
                          ) : (
                            getInitials(row.student.fullName, "ST")
                          )}
                        </span>
                        <Link
                          to={`/student/profiles/${row.student.id}`}
                          className="podium-card__name"
                        >
                          {row.student.fullName}
                          {isMe ? " (you)" : ""}
                        </Link>
                        <span className="podium-card__level">
                          Lv {row.level} · {row.levelTitle}
                        </span>
                        <strong className="podium-card__points">
                          {formatPoints(row.points)} pts
                        </strong>
                        <span className="podium-card__badges">
                          <Medal size={12} aria-hidden="true" /> {row.badges}{" "}
                          {row.badges === 1 ? "badge" : "badges"}
                        </span>
                      </article>
                    );
                  })}
                </div>

                {restOfBoard.length > 0 ? (
                  <ol className="lb-list" aria-label="Leaderboard ranks 4 to 20">
                    {restOfBoard.map((row) => {
                      const isMe =
                        row.student.id === myId ||
                        row.student.id === myRank?.student.id;
                      return (
                        <li
                          key={row.student.id}
                          className={`lb-row ${isMe ? "is-me" : ""}`}
                        >
                          <span className="lb-row__rank">#{row.rank}</span>
                          <span
                            className="lb-row__avatar"
                            aria-hidden="true"
                          >
                            {row.student.profilePhotoUrl ? (
                              <img src={row.student.profilePhotoUrl} alt="" />
                            ) : (
                              getInitials(row.student.fullName, "ST")
                            )}
                          </span>
                          <div className="lb-row__student">
                            <Link
                              to={`/student/profiles/${row.student.id}`}
                              className="lb-row__name"
                            >
                              {row.student.fullName}
                              {isMe ? " (you)" : ""}
                            </Link>
                            <span>
                              Lv {row.level} · {row.levelTitle}
                            </span>
                          </div>
                          <span className="lb-row__badges">
                            <Medal size={13} aria-hidden="true" />
                            {row.badges}
                          </span>
                          <strong className="lb-row__points">
                            {formatPoints(row.points)} pts
                          </strong>
                        </li>
                      );
                    })}
                  </ol>
                ) : null}

                {myRank && !meIsOnBoard ? (
                  <div className="lb-me">
                    <span className="lb-row__rank">#{myRank.rank}</span>
                    <span className="lb-row__avatar" aria-hidden="true">
                      {myRank.student.profilePhotoUrl ? (
                        <img src={myRank.student.profilePhotoUrl} alt="" />
                      ) : (
                        getInitials(myRank.student.fullName, "ME")
                      )}
                    </span>
                    <div className="lb-row__student">
                      <strong>Your spot</strong>
                      <span>
                        Lv {myRank.level} · {myRank.levelTitle}
                      </span>
                    </div>
                    <span className="lb-row__badges">
                      <Medal size={13} aria-hidden="true" />
                      {myRank.badges}
                    </span>
                    <strong className="lb-row__points">
                      {formatPoints(myRank.points)} pts
                    </strong>
                  </div>
                ) : myRank === null ? (
                  <p className="quests-rank-note">
                    Complete a quest to put yourself on the leaderboard.
                  </p>
                ) : null}
              </>
            )}
          </section>
          ) : null}

          <WorkspaceFooter
            className="irl-workspace-footer--student"
            tagline="Points are fun. The memories are the real prize."
            action={
              <Link to="/student/discover" className="sp-button sp-button--ghost">
                Find your next outing <ArrowRight size={15} aria-hidden="true" />
              </Link>
            }
          />
        </>
      )}
    </StudentPageShell>
  );
}

export default StudentQuestsPage;
