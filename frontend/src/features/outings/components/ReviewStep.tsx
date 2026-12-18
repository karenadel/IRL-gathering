import {
  AlertCircle,
  Calendar,
  MapPin,
  Pencil,
  Sparkles,
  UsersRound,
  Wallet,
} from "lucide-react";

import type { OutingFormData } from "../types/outing.types";

export interface ReviewValidationMap {
  title?: string;
  description?: string;
  interestId?: string;
  venueId?: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  budget?: string;
  capacity?: string;
  academicYears?: string;
}

interface ReviewStepProps {
  formData: OutingFormData;
  interestName?: string;
  venueName?: string;
  mode?: "create" | "edit";
  validationErrors?: ReviewValidationMap;
  onEditStep: (step: number) => void;
}

const audienceLabels: Record<string, string> = {
  all: "All students",
  women: "Women students",
  men: "Men students",
};

const yearLabels: Record<string, string> = {
  all: "All years",
  foundation: "Foundation",
  "year-1": "Year 1",
  "year-2": "Year 2",
  "year-3": "Year 3",
  "year-4": "Year 4",
};

const ALL_YEAR_KEYS = ["foundation", "year-1", "year-2", "year-3", "year-4"];

function parseLocalDateTime(dateTime: string): Date | null {
  const [datePart, timePart] = dateTime.split("T");
  if (!datePart || !timePart) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart) || !/^\d{2}:\d{2}$/.test(timePart)) {
    return null;
  }

  const [year, month, day] = datePart.split("-").map(Number);
  const [hours, minutes] = timePart.split(":").map(Number);
  const parsed = new Date(year, month - 1, day, hours, minutes, 0, 0);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDate(dateTime: string) {
  const date = parseLocalDateTime(dateTime);
  if (!date) return "Not selected";

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(dateTime: string) {
  const date = parseLocalDateTime(dateTime);
  if (!date) return "Not selected";

  return date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function ReviewStep({
  formData,
  interestName,
  venueName,
  mode = "create",
  validationErrors = {},
  onEditStep,
}: ReviewStepProps) {
  const budgetText =
    formData.budget === 0
      ? "Free"
      : formData.budget !== null
        ? `${formData.budget} EGP per person`
        : "Not specified (flexible)";

  const capacityText =
    formData.capacity !== null ? `${formData.capacity} places` : "Not set";

  const audienceText = audienceLabels[formData.audience] ?? "Not selected";

  const isAllYearsSelected = ALL_YEAR_KEYS.every((year) =>
    formData.academicYears.includes(year),
  );

  const yearsText =
    formData.academicYears.length === 0
      ? "Not selected"
      : isAllYearsSelected
        ? "All years"
        : formData.academicYears
            .map((year) => yearLabels[year] ?? year)
            .join(", ");

  const basicMissing = validationErrors.title || validationErrors.description;
  const dateTimeMissing =
    validationErrors.date ||
    validationErrors.startTime ||
    validationErrors.endTime;
  const budgetCapMissing = validationErrors.budget || validationErrors.capacity;

  return (
    <section className="outing-form-step">
      <div className="outing-step-heading">
        <span className="outing-eyebrow outing-eyebrow--plum">
          STATION 07 / 07 · FINAL CHECK
        </span>
        <h2>
          {mode === "edit" ? "Review and save changes" : "Review and publish"}
        </h2>
        <p>
          {mode === "edit"
            ? "Double-check any updates before saving your outing."
            : "Take a final look at your outing before sharing it with students."}
        </p>
      </div>

      <div className="outing-review-sections">
        {/* Section 1: Basic Info */}
        <article
          className={`outing-review-section outing-review-section--story ${
            basicMissing ? "is-missing" : ""
          }`}
        >
          <div className="outing-review-section-head">
            <span className="outing-review-section-tag">
              <Sparkles size={14} aria-hidden="true" />
              <span>Basic Info</span>
            </span>
            <button
              type="button"
              className="outing-review-edit-btn"
              onClick={() => onEditStep(1)}
            >
              <Pencil size={13} aria-hidden="true" />
              <span>Edit</span>
            </button>
          </div>

          {formData.imageUrl && (
            <div className="outing-review-image">
              <img src={formData.imageUrl} alt="Outing cover" />
            </div>
          )}

          <div className="outing-review-story-copy">
            <h3>{formData.title.trim() || "Untitled outing"}</h3>
            <p className="outing-review-description">
              {formData.description.trim() || "No description added yet."}
            </p>
            {basicMissing && (
              <p className="outing-review-missing-note">
                <AlertCircle size={14} aria-hidden="true" />
                <span>{basicMissing}</span>
              </p>
            )}
          </div>
        </article>

        {/* Grid of remaining structured stations */}
        <div className="outing-review-grid">
          {/* Station 2: Interest */}
          <article
            className={`outing-review-section outing-review-section--pink ${
              validationErrors.interestId ? "is-missing" : ""
            }`}
          >
            <div className="outing-review-section-head">
              <span className="outing-review-section-tag">
                <Sparkles size={14} aria-hidden="true" />
                <span>Interest</span>
              </span>
              <button
                type="button"
                className="outing-review-edit-btn"
                onClick={() => onEditStep(2)}
              >
                <Pencil size={13} aria-hidden="true" />
                <span>Edit</span>
              </button>
            </div>
            <strong className="outing-review-value">
              {interestName || formData.interestId || "Not selected"}
            </strong>
            {validationErrors.interestId && (
              <p className="outing-review-missing-note">
                <AlertCircle size={14} aria-hidden="true" />
                <span>{validationErrors.interestId}</span>
              </p>
            )}
          </article>

          {/* Station 3: Venue */}
          <article
            className={`outing-review-section outing-review-section--peach ${
              validationErrors.venueId ? "is-missing" : ""
            }`}
          >
            <div className="outing-review-section-head">
              <span className="outing-review-section-tag">
                <MapPin size={14} aria-hidden="true" />
                <span>Venue</span>
              </span>
              <button
                type="button"
                className="outing-review-edit-btn"
                onClick={() => onEditStep(3)}
              >
                <Pencil size={13} aria-hidden="true" />
                <span>Edit</span>
              </button>
            </div>
            <strong className="outing-review-value">
              {venueName || formData.venueId || "Not selected"}
            </strong>
            {validationErrors.venueId && (
              <p className="outing-review-missing-note">
                <AlertCircle size={14} aria-hidden="true" />
                <span>{validationErrors.venueId}</span>
              </p>
            )}
          </article>

          {/* Station 4: Date & Time */}
          <article
            className={`outing-review-section outing-review-section--lavender ${
              dateTimeMissing ? "is-missing" : ""
            }`}
          >
            <div className="outing-review-section-head">
              <span className="outing-review-section-tag">
                <Calendar size={14} aria-hidden="true" />
                <span>Date &amp; Time</span>
              </span>
              <button
                type="button"
                className="outing-review-edit-btn"
                onClick={() => onEditStep(4)}
              >
                <Pencil size={13} aria-hidden="true" />
                <span>Edit</span>
              </button>
            </div>
            <strong className="outing-review-value">
              {formatDate(formData.startAt)}
            </strong>
            <span className="outing-review-subvalue">
              {formatTime(formData.startAt)}
              {formData.endAt && ` – ${formatTime(formData.endAt)}`}
              {formData.endAt.split("T")[0] > formData.startAt.split("T")[0] &&
                ` (${formatDate(formData.endAt)})`}
            </span>
            {dateTimeMissing && (
              <p className="outing-review-missing-note">
                <AlertCircle size={14} aria-hidden="true" />
                <span>{dateTimeMissing}</span>
              </p>
            )}
          </article>

          {/* Station 5: Budget & Capacity */}
          <article
            className={`outing-review-section outing-review-section--mint ${
              budgetCapMissing ? "is-missing" : ""
            }`}
          >
            <div className="outing-review-section-head">
              <span className="outing-review-section-tag">
                <Wallet size={14} aria-hidden="true" />
                <span>Budget &amp; Capacity</span>
              </span>
              <button
                type="button"
                className="outing-review-edit-btn"
                onClick={() => onEditStep(5)}
              >
                <Pencil size={13} aria-hidden="true" />
                <span>Edit</span>
              </button>
            </div>
            <strong className="outing-review-value">{budgetText}</strong>
            <span className="outing-review-subvalue">{capacityText}</span>
            {budgetCapMissing && (
              <p className="outing-review-missing-note">
                <AlertCircle size={14} aria-hidden="true" />
                <span>{budgetCapMissing}</span>
              </p>
            )}
          </article>

          {/* Station 6: Audience */}
          <article
            className={`outing-review-section outing-review-section--purple outing-review-section--wide ${
              validationErrors.academicYears ? "is-missing" : ""
            }`}
          >
            <div className="outing-review-section-head">
              <span className="outing-review-section-tag">
                <UsersRound size={14} aria-hidden="true" />
                <span>Audience &amp; Academic Year</span>
              </span>
              <button
                type="button"
                className="outing-review-edit-btn"
                onClick={() => onEditStep(6)}
              >
                <Pencil size={13} aria-hidden="true" />
                <span>Edit</span>
              </button>
            </div>
            <strong className="outing-review-value">{audienceText}</strong>
            <span className="outing-review-subvalue">{yearsText}</span>
            {validationErrors.academicYears && (
              <p className="outing-review-missing-note">
                <AlertCircle size={14} aria-hidden="true" />
                <span>{validationErrors.academicYears}</span>
              </p>
            )}
          </article>
        </div>
      </div>
    </section>
  );
}

export default ReviewStep;
