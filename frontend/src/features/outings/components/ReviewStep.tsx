
import type { OutingFormData } from "../types/outing.types";

interface ReviewStepProps {
  formData: OutingFormData;
  interestName?: string;
  venueName?: string;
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

function ReviewStep({ formData, interestName, venueName }: ReviewStepProps) {
  const budgetText =
    formData.budget === 0
      ? "Free"
      : formData.budget !== null
        ? `${formData.budget} EGP per person`
        : "Not set";

  const capacityText =
    formData.capacity !== null
      ? `${formData.capacity} places`
      : "Not set";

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

  return (
    <section className="outing-step-content">
      <div className="outing-step-heading">
        <span className="outing-step-eyebrow">STEP 7 OF 7</span>
        <h2>Review and publish</h2>
        <p>Take a final look at your outing before saving it.</p>
      </div>

      <div className="outing-review-card">
        {formData.imageUrl && (
          <div className="outing-review-image">
            <img src={formData.imageUrl} alt="Outing cover" />
          </div>
        )}

        <div className="outing-review-main">
          <h3>{formData.title || "Your outing title"}</h3>

          <p className="outing-review-description">
            {formData.description || "No description added."}
          </p>

          <div className="outing-review-details">
            <div className="outing-review-detail">
              <span className="outing-review-detail-label">Interest</span>
              <strong>
                {interestName || formData.interestId || "Not selected"}
              </strong>
            </div>

            <div className="outing-review-detail">
              <span className="outing-review-detail-label">Venue</span>
              <strong>{venueName || formData.venueId || "Not selected"}</strong>
            </div>

            <div className="outing-review-detail">
              <span className="outing-review-detail-label">Date</span>
              <strong>{formatDate(formData.startAt)}</strong>
            </div>

            <div className="outing-review-detail">
              <span className="outing-review-detail-label">Time</span>
              <strong>
                {formatTime(formData.startAt)}
                {formData.endAt && ` – ${formatTime(formData.endAt)}`}
                {formData.endAt.split("T")[0] > formData.startAt.split("T")[0] && ` (${formatDate(formData.endAt)})`}
              </strong>
            </div>

            <div className="outing-review-detail">
              <span className="outing-review-detail-label">Budget</span>
              <strong>{budgetText}</strong>
            </div>

            <div className="outing-review-detail">
              <span className="outing-review-detail-label">Capacity</span>
              <strong>{capacityText}</strong>
            </div>

            <div className="outing-review-detail">
              <span className="outing-review-detail-label">Audience</span>
              <strong>{audienceText}</strong>
            </div>

            <div className="outing-review-detail">
              <span className="outing-review-detail-label">
                Academic year
              </span>
              <strong>{yearsText}</strong>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ReviewStep;
