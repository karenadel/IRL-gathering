import { useEffect, useRef } from "react";
import { Check, ChevronRight, TrainFront } from "lucide-react";

export interface OutingStepStatus {
  step: number;
  label: string;
  completed: boolean;
  errorCount: number;
  needsAttention: boolean;
}

interface OutingStepperProps {
  currentStep: number;
  stepsStatus: OutingStepStatus[];
  onStepSelect: (step: number) => void;
  disabled?: boolean;
}

function OutingStepper({
  currentStep,
  stepsStatus,
  onStepSelect,
  disabled = false,
}: OutingStepperProps) {
  const stepRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    const activeButton = stepRefs.current[currentStep - 1];
    if (!activeButton) return;

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    activeButton.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [currentStep]);

  const totalSteps = stepsStatus.length || 7;
  const activeRatio =
    totalSteps > 1 ? ((currentStep - 1) / (totalSteps - 1)) * 100 : 0;

  return (
    <nav
      className="the-line-nav"
      aria-label="Outing creation stages"
    >
      <div className="the-line-track-wrap" aria-hidden="true">
        <div className="the-line-rail" />
        <div
          className="the-line-rail-fill"
          style={{ width: `${activeRatio}%` }}
        />
        {stepsStatus.slice(0, -1).map((station, index) => {
          const arrowRatio =
            totalSteps > 1 ? ((index + 0.5) / (totalSteps - 1)) * 100 : 0;
          const isPassed = station.step < currentStep || station.completed;
          return (
            <span
              key={`arrow-${station.step}`}
              className={`the-line-arrow ${isPassed ? "is-passed" : ""}`}
              style={{ left: `${arrowRatio}%` }}
            >
              <ChevronRight size={14} strokeWidth={2.6} />
            </span>
          );
        })}
        <span
          className="the-line-tram"
          style={{ left: `${activeRatio}%` }}
        >
          <TrainFront size={13} strokeWidth={2.2} />
        </span>
      </div>

      <ol className="the-line-stations">
        {stepsStatus.map((station, index) => {
          const isActive = station.step === currentStep;
          const isCompleted = station.completed;
          const needsAttention = station.needsAttention && station.errorCount > 0;

          const stateClass = isActive
            ? "is-active"
            : needsAttention
              ? "is-attention"
              : isCompleted
                ? "is-completed"
                : "is-incomplete";

          const ariaStatus = isActive
            ? "current"
            : needsAttention
              ? `${station.errorCount} ${
                  station.errorCount === 1 ? "issue" : "issues"
                } to fix`
              : isCompleted
                ? "completed"
                : "incomplete";

          return (
            <li
              key={station.step}
              className={`the-line-station ${stateClass}`}
            >

              <button
                ref={(el) => {
                  stepRefs.current[index] = el;
                }}
                type="button"
                className={`the-line-station-btn ${stateClass}`}
                onClick={() => onStepSelect(station.step)}
                disabled={disabled}
                aria-current={isActive ? "step" : undefined}
                aria-label={`Stage ${station.step}: ${station.label} (${ariaStatus})`}
              >
                <span className="the-line-circle">
                  {needsAttention && !isActive ? (
                    <span className="the-line-badge-num" aria-hidden="true">
                      !
                    </span>
                  ) : isCompleted && !isActive ? (
                    <Check
                      size={17}
                      strokeWidth={2.8}
                      className="the-line-check-icon"
                      aria-hidden="true"
                    />
                  ) : (
                    <span>{station.step}</span>
                  )}

                  {needsAttention && (
                    <span className="the-line-error-pill" aria-hidden="true">
                      {station.errorCount}
                    </span>
                  )}
                </span>

                <span className="the-line-label">{station.label}</span>

                <span className="the-line-status-tag" aria-hidden="true">
                  {isActive
                    ? "Active"
                    : needsAttention
                      ? `${station.errorCount} left`
                      : isCompleted
                        ? "Ready"
                        : `Step ${station.step}`}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default OutingStepper;
