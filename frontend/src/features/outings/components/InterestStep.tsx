import { interestEmoji } from "../../interests/utils/interestCategoryEmoji";

import { useEffect, useState } from "react";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import { getInterests } from "../services/interestService";
import type { Interest, OutingFormData } from "../types/outing.types";

interface InterestStepProps {
  formData: OutingFormData;
  onChange: (
    field: keyof OutingFormData,
    value: OutingFormData[keyof OutingFormData],
  ) => void;
  selectionError?: string;
  onSelectName?: (name: string) => void;
}

function InterestStep({
  formData,
  onChange,
  selectionError,
  onSelectName,
}: InterestStepProps) {
  const [interests, setInterests] = useState<Interest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const loadInterests = async () => {
      try {
        setIsLoading(true);
        setError("");

        const data = await getInterests();

        if (!cancelled) {
          setInterests(data);
        }
      } catch (err) {
        if (!cancelled) {
          const apiError = getApiError(err);
          setError(
            apiError.message ||
              "We couldn't load interests. Please try again.",
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    loadInterests();

    return () => {
      cancelled = true;
    };
  }, [retryCount]);

  const handleSelect = (interest: Interest) => {
    onChange("interestId", interest.id);
    onSelectName?.(interest.name);
  };

  return (
    <section className="outing-form-step">
      <div className="outing-step-heading">
        <span className="outing-eyebrow">STEP 02 / 07</span>

        <h2>What are you into?</h2>

        <p>
          Choose the interest that brings your outing together.
          This helps students with similar interests discover your plan.
        </p>
      </div>

      {isLoading && (
        <p className="outing-feedback">
          Loading interests...
        </p>
      )}

      {error && (
        <div className="outing-error" role="alert">
          <p>{error}</p>

          <button
            type="button"
            className="outing-button outing-button-secondary"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Retry
          </button>
        </div>
      )}

      {!isLoading && !error && interests.length === 0 && (
        <p className="outing-feedback">
          No interests are available yet.
        </p>
      )}

      {!isLoading && !error && interests.length > 0 && (
        <div className="outing-interests-grid">
          {interests.map((interest) => {
            const isSelected = formData.interestId === interest.id;

            return (
              <button
                type="button"
                key={interest.id}
                className={`outing-interest-card ${
                  isSelected ? "selected" : ""
                }`}
                onClick={() => handleSelect(interest)}
                aria-pressed={isSelected}
              >
                <span className="outing-interest-name">
                  <span aria-hidden="true">{interestEmoji(interest.name, interest.category, interest.icon)}</span>{" "}
                  {interest.name}
                </span>

                {interest.category && (
                  <span className="outing-interest-category">
                    {interest.category}
                  </span>
                )}

                {isSelected && (
                  <span className="outing-interest-check">
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {selectionError && (
        <p className="outing-field-error outing-audience-error" role="alert">
          {selectionError}
        </p>
      )}
    </section>
  );
}

export default InterestStep;
