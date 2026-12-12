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
  type StudentQuest,
} from "../api/quests.api";

import "./quests.css";

function StudentQuestsPage() {
  const [quests, setQuests] = useState<StudentQuest[]>([]);
  const [badges, setBadges] = useState<EarnedBadge[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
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
      setQuests(nextQuests);
      setBadges(nextBadges);
      setLeaderboard(nextLeaderboard);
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
      intro="Earn points by attending and hosting real outings, then compare your progress on the leaderboard."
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
          <section className="quests-section" aria-labelledby="active-quests">
            <h2 id="active-quests">Current quests</h2>
            {quests.length === 0 ? (
              <p className="quests-muted">No quests are active right now.</p>
            ) : (
              <ul className="quest-list">
                {quests.map((quest) => (
                  <li key={quest.id} className="quest-card">
                    <div className="quest-card__head">
                      <div>
                        <h3>{quest.name}</h3>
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
                      {quest.questType === "outings_attended"
                        ? "attended completed outings"
                        : "hosted completed outings"}
                      {quest.badge ? ` · badge: ${quest.badge.name}` : ""}
                    </p>
                    <div className="quest-card__actions">
                      <span className="quests-muted">
                        Ends {new Date(quest.endAt).toLocaleDateString()}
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
                  <li key={`${badge.id}-${badge.earnedAt}`} className="badge-card">
                    {badge.imageUrl ? (
                      <img src={badge.imageUrl} alt="" width={40} height={40} />
                    ) : (
                      <span className="badge-card__mark" aria-hidden="true">★</span>
                    )}
                    <div>
                      <strong>{badge.name}</strong>
                      <p className="quests-muted">{badge.questName}</p>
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
                    <th scope="col">Points</th>
                    <th scope="col">Badges</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((row) => (
                    <tr key={row.student.id}>
                      <td>{row.rank}</td>
                      <td>{row.student.fullName}</td>
                      <td>{row.points}</td>
                      <td>{row.badges}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </OnboardingLayout>
  );
}

export default StudentQuestsPage;
