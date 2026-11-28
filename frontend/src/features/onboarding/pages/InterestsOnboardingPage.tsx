import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { SEED_INTERESTS } from "../../interests/data/seedInterests";
import { getInterests } from "../../interests/api/interests.api";
import type { Interest } from "../../interests/types/interests.types";
import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { saveMyInterests } from "../api/onboarding.api";
import OnboardingLayout from "../components/OnboardingLayout";
import { useFinishStep } from "../hooks/useFinishStep";
import "../../auth/components/AuthForm.css";
import "./OnboardingPages.css";

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; list: Interest[] };

const MIN_INTERESTS = 1;
const GOAL = 5; // progress bar fills at this many picks

const CATEGORY_EMOJI: Record<string, string> = {
  Sports: "⚽",
  Music: "🎧",
  "Food & drink": "🍜",
  Outdoors: "🏕️",
  Games: "🎲",
  "Arts & culture": "🎨",
  Tech: "💻",
  Other: "✨",
};

const INTEREST_EMOJI: Record<string, string> = {
  Football: "⚽", Basketball: "🏀", Padel: "🎾", Running: "🏃", Gym: "🏋️", Swimming: "🏊",
  "Live music": "🎤", "Playing an instrument": "🎸", "Open mic nights": "🎙️", Concerts: "🎶",
  Coffee: "☕", "Street food": "🌯", "Cooking together": "🍳", Brunch: "🥞",
  Hiking: "🥾", Camping: "⛺", Cycling: "🚴", "Day trips": "🚌",
  "Board games": "♟️", "Video games": "🎮", Chess: "♞", "Escape rooms": "🗝️",
  Photography: "📸", Museums: "🏛️", "Film nights": "🎬", Drawing: "✏️",
  Hackathons: "⚡", "Side projects": "🛠️", Robotics: "🤖", "Study groups": "📚",
};

const emojiFor = (i: Interest) =>
  INTEREST_EMOJI[i.interestName] ??
  CATEGORY_EMOJI[i.interestCategory?.trim() || "Other"] ??
  "✨";

function vibe(n: number) {
  if (n === 0) return "Tap anything that sounds fun 👇";
  if (n === 1) return "Good start. Keep going!";
  if (n < GOAL) return "Now we’re talking 🔥";
  return "Your outings are going to be so good!";
}

function groupByCategory(list: Interest[]) {
  const groups = new Map<string, Interest[]>();
  for (const interest of list) {
    const key = interest.interestCategory?.trim() || "Other";
    groups.set(key, [...(groups.get(key) ?? []), interest]);
  }
  return [...groups.entries()];
}

interface Props {
  /** Dev preview only: show this list instead of calling the API. */
  previewList?: Interest[];
}

function InterestsOnboardingPage({ previewList: previewProp }: Props) {
  const { user } = useAuth();
  const { pathname } = useLocation();

  const previewList =
    previewProp ??
    (import.meta.env.DEV && pathname.startsWith("/preview/") ? SEED_INTERESTS : undefined);

  const finishStep = useFinishStep();

  const [load, setLoad] = useState<LoadState>(
    previewList ? { status: "ready", list: previewList } : { status: "loading" }
  );
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (previewList) return;
    let cancelled = false;

    getInterests()
      .then((list) => {
        if (!cancelled) setLoad({ status: "ready", list });
      })
      .catch(() => {
        if (!cancelled) setLoad({ status: "error" });
      });

    return () => {
      cancelled = true;
    };
  }, [attempt, previewList]);

  function retry() {
    setLoad({ status: "loading" });
    setAttempt((n) => n + 1);
  }

  function toggle(id: number) {
    setError(null);
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function surpriseMe() {
    if (load.status !== "ready") return;
    setError(null);
    const pool = load.list.filter((i) => !selected.includes(i.interestId));
    const picks = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    setSelected((prev) => [...prev, ...picks.map((p) => p.interestId)]);
  }

  async function handleContinue() {
    if (selected.length < MIN_INTERESTS) {
      setError("Pick at least one interest to continue.");
      return;
    }

    if (previewList) {
      setNotice(`Preview only: ${selected.length} selected, nothing was saved.`);
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await saveMyInterests(selected);
    } catch (err) {
      setError(getApiError(err).message);
      setBusy(false);
      return;
    }
    await finishStep();
  }

  const firstName = user?.fullName?.split(" ")[0];
  const progress = Math.min(100, (selected.length / GOAL) * 100);

  return (
    <OnboardingLayout
      title={firstName ? `${firstName}, what are you into?` : "What are you into?"}
      intro="Pick the things you’d actually go out for. We’ll use them to suggest outings and people. You can change them later."
    >
      {load.status === "loading" && <p role="status">Loading interests…</p>}

      {load.status === "error" && (
        <>
          <p className="form-message form-message--err" role="alert">
            Couldn’t load interests.
          </p>
          <button type="button" className="form-secondary" onClick={retry}>
            Try again
          </button>
        </>
      )}

      {load.status === "ready" && (
        <>
          {load.list.length === 0 && <p>No interests are available yet.</p>}

          <div className="fun-top">
            <p className="fun-vibe" aria-live="polite" key={vibe(selected.length)}>
              {vibe(selected.length)}
            </p>
            <button
              type="button"
              className="fun-surprise"
              onClick={surpriseMe}
              disabled={busy}
            >
              🎲 Surprise me
            </button>
          </div>

          <div
            className="fun-progress"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={GOAL}
            aria-valuenow={Math.min(selected.length, GOAL)}
            aria-label="Interests picked"
          >
            <div
              className={`fun-progress__bar ${selected.length >= GOAL ? "is-full" : ""}`}
              style={{ width: `${progress}%` }}
            />
          </div>

          {groupByCategory(load.list).map(([category, items]) => (
            <fieldset className="interest-group" key={category}>
              <legend>
                <span className="fun-cat-emoji" aria-hidden="true">
                  {CATEGORY_EMOJI[category] ?? "✨"}
                </span>
                {category}
              </legend>
              <div className="fun-chips">
                {items.map((i, idx) => {
                  const on = selected.includes(i.interestId);
                  return (
                    <button
                      key={i.interestId}
                      type="button"
                      className={`fun-chip ${on ? "fun-chip--on" : ""}`}
                      style={{ ["--tilt" as string]: `${(idx % 2 ? 1 : -1) * (1 + (idx % 3))}deg` }}
                      aria-pressed={on}
                      onClick={() => toggle(i.interestId)}
                      disabled={busy}
                    >
                      <span className="fun-chip__emoji" aria-hidden="true">
                        {emojiFor(i)}
                      </span>
                      {i.interestName}
                      {on && (
                        <span className="fun-chip__check" aria-hidden="true">
                          ✓
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}

          <div className="onb-footer">
            {error && (
              <p className="form-message form-message--err" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <p className="form-message form-message--ok" role="status">
                {notice}
              </p>
            )}
            <div className="onb-footer__row">
              <span className="onb-footer__count" aria-live="polite">
                <strong key={selected.length} className="fun-count">
                  {selected.length}
                </strong>{" "}
                picked
              </span>
              <button
                type="button"
                className="form-submit onb-footer__submit"
                onClick={handleContinue}
                disabled={busy || load.list.length === 0}
              >
                {busy ? "Saving…" : "Let’s go →"}
              </button>
            </div>
          </div>
        </>
      )}
    </OnboardingLayout>
  );
}

export default InterestsOnboardingPage;