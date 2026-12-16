
import { useEffect, useState } from "react";
import {
  getInterests,
  getMyInterestIds,
} from "../../interests/api/interests.api";
import type { Interest } from "../../interests/types/interests.types";
import {
  interestCategoryEmoji,
  interestEmoji,
} from "../../interests/utils/interestCategoryEmoji";
import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { LoadingState } from "../../../shared/components/PageState";
import { saveMyInterests } from "../api/onboarding.api";
import { AuthScene } from "../../../components/auth/AuthLayout";
import { useFinishStep } from "../hooks/useFinishStep";
import "./OnboardingPages.css";

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; list: Interest[] };

const MIN_INTERESTS = 1;
const GOAL = 5;

function vibe(n: number) {
  if (n === 0) return "Tap anything that sounds fun 👇";
  if (n === 1) return "Good start. Keep going!";
  if (n < GOAL) return "Now we're talking 🔥";
  return "Your outings are going to be so good!";
}

function groupByCategory(list: Interest[]) {
  const groups = new Map<string, Interest[]>();

  for (const interest of list) {
    const key = interest.category?.trim() || "Other";
    groups.set(key, [...(groups.get(key) ?? []), interest]);
  }

  return [...groups.entries()];
}

function InterestsOnboardingPage() {
  const { user } = useAuth();
  const finishStep = useFinishStep();

  const [load, setLoad] = useState<LoadState>({
    status: "loading",
  });
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    Promise.all([getInterests(), getMyInterestIds()])
      .then(([list, selectedIds]) => {
        if (!cancelled) {
          setSelected(selectedIds);
          setLoad({ status: "ready", list });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoad({ status: "error" });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  function retry() {
    setLoad({ status: "loading" });
    setAttempt((n) => n + 1);
  }

  function toggle(id: number) {
    setError(null);

    setSelected((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id]
    );
  }

  function surpriseMe() {
    if (load.status !== "ready") return;

    setError(null);
    const pool = load.list.filter((i) => i.isActive && !selected.includes(i.id));
    const picks = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    setSelected((prev) => [...prev, ...picks.map((p) => p.id)]);
  }

  async function handleContinue() {
    if (selected.length < MIN_INTERESTS) {
      setError("Pick at least one interest to continue.");
      return;
    }

    setBusy(true);
    setError(null);

    try {
      await saveMyInterests(selected);
      await finishStep();
    } catch (err) {
      setError(getApiError(err).message);
      setBusy(false);
    }
  }

  const firstName = user?.fullName?.split(" ")[0];

  const progress = Math.min(
    100,
    (selected.length / GOAL) * 100
  );

  return (
    <>
      <AuthScene
        mode="signup"
        promo={{
          title: firstName
            ? `${firstName}, what are you into?`
            : "What are you into?",
          body: "Pick the things you'd actually go out for. We'll use them to suggest outings and people. You can change them later.",
        }}
      />

      <div className="auth-interests">
        <h1 className="auth-title">Pick your interests.</h1>

        <p className="auth-lead">
          Choose at least one to personalize your campus outings.
        </p>

        {/* Loading */}
        {load.status === "loading" && (
          <div className="auth-loading">
            <LoadingState message="Loading interests…" />
          </div>
        )}

        {/* Error */}
        {load.status === "error" && (
          <>
            <p className="auth-alert" role="alert">
              Couldn't load interests.
            </p>

            <button
              type="button"
              className="auth-btn auth-btn--ghost"
              onClick={retry}
            >
              Try again
            </button>
          </>
        )}

        {/* Interests */}
        {load.status === "ready" && (
          <>
            {load.list.length === 0 ? (
              <p className="auth-lead">
                No interests are available yet.
              </p>
            ) : (
              <>
                {/* Top section */}
                <div className="fun-top">
                  <p
                    className="fun-vibe"
                    aria-live="polite"
                    key={vibe(selected.length)}
                  >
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

                {/* Progress bar */}
                <div
                  className="fun-progress"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={GOAL}
                  aria-valuenow={Math.min(selected.length, GOAL)}
                  aria-label="Interests picked"
                >
                  <div
                    className={`fun-progress__bar ${
                      selected.length >= GOAL ? "is-full" : ""
                    }`}
                    style={{ width: `${progress}%` }}
                  />
                </div>

                {/* Interest groups */}
                <div className="fun-groups">
                  {groupByCategory(load.list).map(
                    ([category, items]) => (
                      <fieldset
                        className="interest-group"
                        key={category}
                      >
                        <legend>
                          <span
                            className="fun-cat-emoji"
                            aria-hidden="true"
                          >
                            {interestCategoryEmoji(category)}
                          </span>
                          {category}
                        </legend>

                        <div className="fun-chips">
                          {items.map((interest, idx) => {
                            const on = selected.includes(
                              interest.id
                            );

                            return (
                              <button
                                key={interest.id}
                                type="button"
                                className={`fun-chip ${
                                  on ? "fun-chip--on" : ""
                                }`}
                                style={{
                                  ["--tilt" as string]: `${
                                    (idx % 2 ? 1 : -1) *
                                    (1 + (idx % 3))
                                  }deg`,
                                }}
                                aria-pressed={on}
                                onClick={() =>
                                  toggle(interest.id)
                                }
                                disabled={busy || (!interest.isActive && !on)}
                              >
                                <span
                                  className="fun-chip__emoji"
                                  aria-hidden="true"
                                >
                                  {interestEmoji(interest.name, interest.category)}
                                </span>

                                {interest.name}
                                {!interest.isActive && " (inactive)"}

                                {on && (
                                  <span
                                    className="fun-chip__check"
                                    aria-hidden="true"
                                  >
                                    ✓
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>
                    )
                  )}
                </div>
              </>
            )}

            {/* Footer */}
            {error && (
              <p className="auth-alert" role="alert">
                {error}
              </p>
            )}

            <div className="onb-footer">
              <div className="onb-footer__row">
                <span
                  className="onb-footer__count"
                  aria-live="polite"
                >
                  <strong
                    key={selected.length}
                    className="fun-count"
                  >
                    {selected.length}
                  </strong>{" "}
                  picked
                </span>

                <button
                  type="button"
                  className="auth-btn onb-footer__submit"
                  onClick={handleContinue}
                  disabled={
                    busy ||
                    load.list.length === 0
                  }
                >
                  {busy ? "Saving…" : "Let's go →"}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}

export default InterestsOnboardingPage;
