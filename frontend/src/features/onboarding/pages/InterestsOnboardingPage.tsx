import { useEffect, useState } from "react";
import {
  getInterests,
  getMyInterestIds,
} from "../../interests/api/interests.api";
import InterestsShelfExperience from "../../interests/components/InterestsShelfExperience";
import type { Interest } from "../../interests/types/interests.types";
import { useAuth } from "../../auth/hooks/useAuth";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { saveMyInterests } from "../api/onboarding.api";
import OnboardingLayout from "../components/OnboardingLayout";
import { useFinishStep } from "../hooks/useFinishStep";
import "../../auth/components/AuthForm.css";
import "./OnboardingPages.css";

const MIN_INTERESTS = 1;
const GOAL = 5;

function vibe(n: number) {
  if (n === 0) return "Tap what you love to start your shelf.";
  if (n === 1) return "Good start — keep collecting.";
  if (n < GOAL) return "Starting to feel like your world.";
  return "Your recommendations are going to be spot on.";
}

function InterestsOnboardingPage() {
  const { user } = useAuth();
  const finishStep = useFinishStep();

  const [interests, setInterests] = useState<Interest[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [hasLoadedSelection, setHasLoadedSelection] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setIsLoading(true);
      setLoadError(null);

      try {
        if (hasLoadedSelection) {
          const list = await getInterests();
          if (!cancelled) {
            setInterests(list);
          }
        } else {
          const [list, selectedIds] = await Promise.all([
            getInterests(),
            getMyInterestIds(),
          ]);
          if (!cancelled) {
            setInterests(list);
            setSelected(selectedIds);
            setHasLoadedSelection(true);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(getApiError(err).message);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [attempt, hasLoadedSelection]);

  function retry() {
    setAttempt((n) => n + 1);
  }

  function toggle(id: number) {
    setError(null);
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function surpriseMe() {
    if (interests.length === 0) return;
    setError(null);
    const pool = interests.filter((i) => !selected.includes(i.id));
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
    } catch (err) {
      setError(getApiError(err).message);
      setBusy(false);
      return;
    }
    await finishStep();
  }

  const firstName = user?.fullName?.split(" ")[0];

  return (
    <OnboardingLayout
      title={firstName ? `${firstName}, what are you into?` : "What are you into?"}
      intro="Pick the things you'd actually go out for. We'll use them to suggest outings and people. You can update your shelf anytime."
    >
      <InterestsShelfExperience
        interests={interests}
        selectedIds={selected}
        isLoading={isLoading}
        loadError={loadError}
        busy={busy}
        title="What's your world made of?"
        subtitle={vibe(selected.length)}
        journeyLabel="ONBOARDING · BUILD YOUR SHELF"
        onToggle={toggle}
        onSurpriseMe={surpriseMe}
        onRetry={retry}
        onCatalogChange={setInterests}
        onRemovedFromSelection={(id) =>
          setSelected((prev) => prev.filter((item) => item !== id))
        }
        footer={
          <div className="ks-world-footer">
            <div>
              <strong style={{ fontSize: 14, color: "var(--ks-plum)" }}>
                {selected.length} picked
              </strong>
              {error ? (
                <p
                  className="form-message form-message--err"
                  role="alert"
                  style={{ margin: "4px 0 0" }}
                >
                  {error}
                </p>
              ) : (
                <p
                  style={{
                    margin: "2px 0 0",
                    fontSize: 12.5,
                    color: "var(--ks-muted)",
                  }}
                >
                  Pick at least {MIN_INTERESTS} interest to unlock IRL.
                </p>
              )}
            </div>

            <button
              type="button"
              className="ks-btn ks-btn--primary"
              onClick={handleContinue}
              disabled={busy || interests.length === 0}
            >
              {busy ? "Saving…" : "Let's go →"}
            </button>
          </div>
        }
      />
    </OnboardingLayout>
  );
}

export default InterestsOnboardingPage;
