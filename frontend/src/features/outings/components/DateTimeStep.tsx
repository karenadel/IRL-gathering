
import type { OutingFormData } from "../types/outing.types";
import { outingEndDateTime } from "../utils/outingSchedule";

interface DateTimeStepProps {
  formData: OutingFormData;
  onChange: (
    field: keyof OutingFormData,
    value: OutingFormData[keyof OutingFormData],
  ) => void;
  errors: {
    date?: string;
    startTime?: string;
    endTime?: string;
  };
}

function DateTimeStep({
  formData,
  onChange,
  errors,
}: DateTimeStepProps) {
  // نستخرج التاريخ ووقت البداية والنهاية من البيانات المحفوظة
  const date = formData.startAt.split("T")[0] || "";
  const startTime = formData.startAt.split("T")[1] || "";
  const endTime = formData.endAt.split("T")[1] || "";

  const handleDateChange = (newDate: string) => {
    onChange(
      "startAt",
      newDate && startTime ? `${newDate}T${startTime}` : newDate
        ? `${newDate}T`
        : "",
    );

    onChange(
      "endAt",
      outingEndDateTime(newDate, startTime, endTime),
    );
  };

  const handleStartTimeChange = (newTime: string) => {
    onChange(
      "startAt",
      newTime ? `${date}T${newTime}` : date ? `${date}T` : "",
    );
    onChange("endAt", outingEndDateTime(date, newTime, endTime));
  };

  const handleEndTimeChange = (newTime: string) => {
    onChange(
      "endAt",
      outingEndDateTime(date, startTime, newTime),
    );
  };

  // أقل تاريخ مسموح به هو تاريخ اليوم
  const today = new Date();
  const minDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  return (
    <section className="outing-form-step">
      <div className="outing-step-heading">
        <span className="outing-eyebrow outing-eyebrow--lavender">
          STATION 04 / 07 · SCHEDULE
        </span>

        <h2>Date and time</h2>

        <p>
          Pick the perfect time for your outing. Make sure everyone knows when
          to show up.
        </p>
      </div>

      <div
        className={`outing-field ${errors.date ? "has-error" : ""}`}
        data-field="date"
      >
        <label htmlFor="outing-date">Outing date</label>

        <input
          id="outing-date"
          type="date"
          value={date}
          min={minDate}
          onChange={(event) =>
            handleDateChange(event.target.value)
          }
          aria-invalid={Boolean(errors.date)}
        />

        {errors.date && (
          <span className="outing-field-error">
            {errors.date}
          </span>
        )}
      </div>

      <div className="outing-date-time-grid">
        <div
          className={`outing-field ${errors.startTime ? "has-error" : ""}`}
          data-field="startTime"
        >
          <label htmlFor="outing-start-time">
            Start time <span>· Cairo</span>
          </label>

          <input
            id="outing-start-time"
            type="time"
            value={startTime}
            onChange={(event) =>
              handleStartTimeChange(event.target.value)
            }
            aria-invalid={Boolean(errors.startTime)}
          />

          {errors.startTime && (
            <span className="outing-field-error">
              {errors.startTime}
            </span>
          )}
        </div>

        <div
          className={`outing-field ${errors.endTime ? "has-error" : ""}`}
          data-field="endTime"
        >
          <label htmlFor="outing-end-time">
            End time <span>· Cairo</span>
          </label>

          <input
            id="outing-end-time"
            type="time"
            value={endTime}
            onChange={(event) =>
              handleEndTimeChange(event.target.value)
            }
            aria-invalid={Boolean(errors.endTime)}
            aria-describedby={date && formData.endAt.split("T")[0] > date ? "outing-next-day" : undefined}
          />

          {date && endTime && formData.endAt.split("T")[0] > date && (
            <span id="outing-next-day" className="outing-next-day" role="status">
              Ends the next day · {new Date(`${formData.endAt.split("T")[0]}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
            </span>
          )}

          {errors.endTime && (
            <span className="outing-field-error">
              {errors.endTime}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

export default DateTimeStep;
