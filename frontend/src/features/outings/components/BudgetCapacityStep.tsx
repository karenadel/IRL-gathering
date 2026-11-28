
import type { OutingFormData } from "../types/outing.types";

interface BudgetCapacityStepProps {
  formData: OutingFormData;
  onChange: (
    field: keyof OutingFormData,
    value: OutingFormData[keyof OutingFormData],
  ) => void;
  errors: {
    budget?: string;
    capacity?: string;
  };
}

function BudgetCapacityStep({
  formData,
  onChange,
  errors,
}: BudgetCapacityStepProps) {
  return (
    <section className="outing-step-content">
      <div className="outing-step-heading">
        <span className="outing-step-eyebrow">STEP 5 OF 7</span>
        <h2>Budget and capacity</h2>
        <p>
          Set the expected cost per person and how many students can join.
        </p>
      </div>

      <div className="outing-field">
        <label htmlFor="outing-budget">Budget per person (EGP)</label>
        <input
          id="outing-budget"
          type="number"
          min="0"
          step="1"
          placeholder="Enter amount in EGP"
          value={formData.budget ?? ""}
          aria-invalid={Boolean(errors.budget)}
          onChange={(event) =>
            onChange(
              "budget",
              event.target.value === "" ? null : Number(event.target.value),
            )
          }
        />
        <span className="outing-field-hint">
          Enter 0 if the outing is free.
        </span>
        {errors.budget && (
          <span className="outing-field-error">{errors.budget}</span>
        )}
      </div>

      <div className="outing-field">
        <label htmlFor="outing-capacity">Total capacity</label>
        <input
          id="outing-capacity"
          type="number"
          min="1"
          step="1"
          placeholder="How many students can join?"
          value={formData.capacity ?? ""}
          aria-invalid={Boolean(errors.capacity)}
          onChange={(event) =>
            onChange(
              "capacity",
              event.target.value === "" ? null : Number(event.target.value),
            )
          }
        />
        <span className="outing-field-hint">
          Set the maximum number of students who can join this outing.
        </span>
        {errors.capacity && (
          <span className="outing-field-error">{errors.capacity}</span>
        )}
      </div>
    </section>
  );
}

export default BudgetCapacityStep;
