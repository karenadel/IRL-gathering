
import { useEffect, useState } from "react";

import { getInterests } from "../services/interestService";
import type { Interest, OutingFormData } from "../types/outing.types";

interface InterestStepProps {
  formData: OutingFormData;
  onChange: (
    field: keyof OutingFormData,
    value: OutingFormData[keyof OutingFormData],
  ) => void;
}

function InterestStep({ formData, onChange }: InterestStepProps) {
  const [interests, setInterests] = useState<Interest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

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
      } catch {
        if (!cancelled) {
          setError("We couldn't load interests. Please try again.");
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
  }, []);

  const handleSelect = (interestId: string) => {
    onChange("interestId", interestId);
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
        <div className="outing-error">
          <p>{error}</p>

          <button
            type="button"
            className="outing-button outing-button-secondary"
            onClick={() => window.location.reload()}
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
                onClick={() => handleSelect(interest.id)}
                aria-pressed={isSelected}
              >
                <span className="outing-interest-name">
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
    </section>
  );
}

export default InterestStep;
