import { useCallback, useEffect, useState } from "react";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import OnboardingLayout from "../../onboarding/components/OnboardingLayout";
import {
  completeQuest,
  getEarnedBadges,
  getQuestLeaderboard,
  getStudentQuests,
  type EarnedBadge,
  type LeaderboardRow,
  type QuestSummary,
  type StudentQuest,
} from "../api/quests.api";

import "./quests.css";

const ACTIVITY_LABELS = {
  outings_attended: "completed outings attended",
  outings_hosted: "completed outings hosted",
  reviews_written: "outing reviews written",
  memories_shared: "Memories shared",
  comments_written: "Memory comments written",
  interests_explored: "different outing interests attended",
};

function StudentQuestsPage() {
  const [quests, setQuests] = useState<StudentQuest[]>([]);
  const [badges, setBadges] = useState<EarnedBadge[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [summary, setSummary] = useState<QuestSummary | null>(null);
  const [myRank, setMyRank] = useState<LeaderboardRow | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [nextQuests, nextBadges, nextLeaderboard] = await Promise.all([
        getStudentQuests(),
        getEarnedBadges(),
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
  }, []);

  useEffect(() => {
    // Defer the first state update so the effect only schedules the fetch.
    queueMicrotask(() => void load());
  }, [load]);

  async function claim(quest: StudentQuest) {
    setCompletingId(quest.id);
    setError(null);
    try {
      const completion = await completeQuest(quest.id);
      setNotice(
        `Quest complete: ${completion.rewardPoints} points${
          completion.badge ? ` and the ${completion.badge.name} badge` : ""
        }.`
      );
      await load();
    } catch (caught) {
      setError(getApiError(caught).message);
    } finally {
      setCompletingId(null);
    }
  }

  return (
    <OnboardingLayout
      title="Quests & badges."
      intro="Explore, host, review and share real outings to unlock badges, levels and a place on the leaderboard."
    >
      {error && (
        <div className="quests-alert quests-alert--error" role="alert">
          <p>{error}</p>
          <button type="button" className="quest-btn quest-btn--ghost" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}
      {notice && (
        <div className="quests-alert quests-alert--success" role="status">
          <p>{notice}</p>
          <button type="button" className="quest-btn quest-btn--ghost" onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </div>
      )}

      {isLoading ? (
        <p className="quests-muted">Loading quests…</p>
      ) : (
        <>
          {summary && (
            <section className="quest-hero" aria-label="Your achievement summary">
              <div className="quest-hero__headline">
                <div>
                  <span className="quest-hero__eyebrow">Your journey</span>
                  <h2>Level {summary.level} · {summary.levelTitle}</h2>
                </div>
                <strong>{summary.totalPoints} points</strong>
              </div>
              <div className="quest-progress quest-progress--level" role="progressbar"
                aria-valuenow={summary.pointsIntoLevel} aria-valuemax={summary.levelSpan}
                aria-label="Progress toward next level">
                <span style={{ width: `${100 * summary.pointsIntoLevel / summary.levelSpan}%` }} />
              </div>
              <p>{summary.pointsToNextLevel} points to level {summary.level + 1}</p>
              <div className="quest-hero__stats">
                <span><strong>{summary.completedQuests}</strong> quests completed</span>
                <span><strong>{summary.badges}</strong> badges earned</span>
                <span><strong>{summary.rank === null ? "—" : `#${summary.rank}`}</strong> leaderboard rank</span>
              </div>
            </section>
          )}
          <section className="quests-section" aria-labelledby="active-quests">
            <h2 id="active-quests">Your quests</h2>
            {quests.length === 0 ? (
              <p className="quests-muted">No current or recently ended quests. Check back soon.</p>
            ) : (
              <ul className="quest-list">
                {quests.map((quest) => (
                  <li key={quest.id} className={`quest-card ${quest.state === "ended" ? "quest-card--ended" : ""}`}>
                    <div className="quest-card__head">
                      <div>
                        <h3>{quest.name} {quest.completed ? "✓" : ""}</h3>
                        <p className="quests-muted">{quest.description ?? "No description."}</p>
                      </div>
                      <span className="quest-card__points">+{quest.rewardPoints} pts</span>
                    </div>
                    <div className="quest-progress" aria-label={`Progress: ${quest.progress} of ${quest.targetValue}`}>
                      <span
                        style={{
                          width: `${Math.min(100, Math.round((quest.progress / quest.targetValue) * 100))}%`,
                        }}
                      />
                    </div>
                    <p className="quests-muted">
                      {quest.progress} / {quest.targetValue} ·{" "}
                      {ACTIVITY_LABELS[quest.questType]}
                      {quest.badge ? ` · badge: ${quest.badge.name}` : ""}
                    </p>
                    <div className="quest-card__actions">
                      <span className="quests-muted">
                        {quest.state === "ended" ? "Ended" : "Ends"} {new Date(quest.endAt).toLocaleDateString()}
                      </span>
                      <button
                        type="button"
                        className="quest-btn quest-btn--primary"
                        disabled={!quest.canComplete || completingId === quest.id}
                        onClick={() => void claim(quest)}
                      >
                        {quest.completed
                          ? "Completed"
                          : completingId === quest.id
                            ? "Recording…"
                            : quest.state === "ended"
                              ? "Quest ended"
                              : quest.canComplete
                              ? "Complete quest"
                              : "Keep going"}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="quests-section" aria-labelledby="earned-badges">
            <h2 id="earned-badges">Your badges</h2>
            {badges.length === 0 ? (
              <p className="quests-muted">Complete a badge quest to earn your first badge.</p>
            ) : (
              <ul className="badge-list">
                {badges.map((badge) => (
                  <li key={badge.id} className={`badge-card badge-card--${badge.tier}`}>
                    {badge.imageUrl ? (
                      <img src={badge.imageUrl} alt="" width={40} height={40} />
                    ) : (
                      <span className="badge-card__mark" aria-hidden="true">★</span>
                    )}
                    <div>
                      <strong>{badge.name} · {badge.tier}</strong>
                      <p className="quests-muted">{badge.questName}</p>
                      <p className="quests-muted">Earned {new Date(badge.earnedAt).toLocaleDateString()}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="quests-section" aria-labelledby="leaderboard">
            <h2 id="leaderboard">Leaderboard</h2>
            {leaderboard.length === 0 ? (
              <p className="quests-muted">No points have been awarded yet.</p>
            ) : (
              <table className="quest-leaderboard">
                <thead>
                  <tr>
                    <th scope="col">Rank</th>
                    <th scope="col">Student</th>
                    <th scope="col">Level</th>
                    <th scope="col">Points</th>
                    <th scope="col">Badges</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((row) => (
                    <tr key={row.student.id}>
                      <td>{row.rank}</td>
                      <td>{row.student.fullName}</td>
                      <td>{row.level} · {row.levelTitle}</td>
                      <td>{row.points}</td>
                      <td>{row.badges}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {myRank && myRank.rank > leaderboard.length && (
              <p className="quests-muted">
                Your rank: #{myRank.rank} · Level {myRank.level} · {myRank.points} points
              </p>
            )}
          </section>
        </>
      )}
    </OnboardingLayout>
  );
}

export default StudentQuestsPage;
