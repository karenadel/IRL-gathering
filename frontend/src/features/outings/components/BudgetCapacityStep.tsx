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
  minCapacity?: number;
}

function BudgetCapacityStep({
  formData,
  onChange,
  errors,
  minCapacity = 1,
}: BudgetCapacityStepProps) {
  const effectiveMinCapacity = Math.max(1, minCapacity);

  return (
    <section className="outing-form-step">
      <div className="outing-step-heading">
        <span className="outing-eyebrow outing-eyebrow--mint">
          STATION 05 / 07 · SPOTS &amp; COST
        </span>
        <h2>Budget and capacity</h2>
        <p>
          Set an optional expected cost per person and choose how many students
          can join your outing.
        </p>
      </div>

      <div
        className={`outing-field ${errors.budget ? "has-error" : ""}`}
        data-field="budget"
      >
        <label htmlFor="outing-budget">
          Budget per person (EGP){" "}
          <span className="outing-optional">(optional)</span>
        </label>
        <input
          id="outing-budget"
          type="number"
          min="0"
          step="1"
          placeholder="Leave blank if flexible, or enter 0 if free"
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
          Enter 0 for a free outing, an estimated EGP amount, or leave blank if
          each person pays their own way.
        </span>
        {errors.budget && (
          <span className="outing-field-error">{errors.budget}</span>
        )}
      </div>

      <div
        className={`outing-field ${errors.capacity ? "has-error" : ""}`}
        data-field="capacity"
      >
        <label htmlFor="outing-capacity">Total capacity</label>
        <input
          id="outing-capacity"
          type="number"
          min={effectiveMinCapacity}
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
          {minCapacity > 1
            ? `At least ${minCapacity} accepted participants have already joined, so capacity cannot be lower than ${minCapacity}.`
            : "Set the maximum number of students who can join this outing."}
        </span>
        {errors.capacity && (
          <span className="outing-field-error">{errors.capacity}</span>
        )}
      </div>
    </section>
  );
}

export default BudgetCapacityStep;
