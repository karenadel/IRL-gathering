import { useEffect, useRef, useState } from "react";
import type { OutingFormData } from "../types/outing.types";
import { outingEndDateTime } from "../utils/outingSchedule";

interface Props {
  formData: OutingFormData;
  onChange: (field: keyof OutingFormData, value: OutingFormData[keyof OutingFormData]) => void;
  errors: { date?: string; startTime?: string; endTime?: string };
}
function dateValue(day: Date) {
  return [day.getFullYear(), String(day.getMonth() + 1).padStart(2, "0"),
    String(day.getDate()).padStart(2, "0")].join("-");
}
function displayTime(value: string) {
  if (!value) return "Choose time";
  const [hour, minute] = value.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}
function TimeColumn({ title, values, selected, onSelect }: {
  title: string; values: string[]; selected: string; onSelect: (value: string) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const index = values.indexOf(selected);
    if (scrollRef.current && index >= 0) scrollRef.current.scrollTop = Math.max(0, index * 42 - 80);
  }, [selected, values]);
  return <div className="outing-picker-column">
    <span>{title}</span>
    <div ref={scrollRef} className="outing-picker-scroll" role="group" aria-label={title}>
      {values.map((value) => <button key={value} type="button"
        className={selected === value ? "is-selected" : ""}
        aria-pressed={selected === value} onClick={() => onSelect(value)}>{value}</button>)}
    </div>
  </div>;
}
function DateTimeStep({ formData, onChange, errors }: Props) {
  const date = formData.startAt.split("T")[0] || "";
  const startTime = formData.startAt.split("T")[1] || "";
  const endTime = formData.endAt.split("T")[1] || "";
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<"start" | "end">("start");
  const [monthOffset, setMonthOffset] = useState(0);
  const today = new Date();
  const todayValue = dateValue(today);
  const tomorrowValue = dateValue(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1));
  const month = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const dayCount = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const days = Array.from({ length: month.getDay() + dayCount }, (_, index) =>
    index < month.getDay() ? null : new Date(month.getFullYear(), month.getMonth(), index - month.getDay() + 1));
  function changeDate(next: string) {
    onChange("startAt", `${next}T${startTime}`);
    onChange("endAt", outingEndDateTime(next, startTime, endTime));
  }
  function changeTime(next: string) {
    if (editing === "start") {
      onChange("startAt", `${date || todayValue}T${next}`);
      onChange("endAt", outingEndDateTime(date || todayValue, next, endTime));
    } else {
      if (!date) onChange("startAt", `${todayValue}T${startTime}`);
      onChange("endAt", outingEndDateTime(date || todayValue, startTime, next));
    }
  }
  function show(part: "date" | "start" | "end") {
    if (part !== "date") setEditing(part);
    if (date) {
      const [year, selectedMonth] = date.split("-").map(Number);
      setMonthOffset((year - today.getFullYear()) * 12 + selectedMonth - today.getMonth() - 1);
    }
    setOpen(true);
  }
  const currentTime = editing === "start" ? startTime : endTime;
  const [hourPart, minute = "00"] = currentTime.split(":");
  const hour24 = Number(hourPart);
  const hour = currentTime ? String(hour24 % 12 || 12).padStart(2, "0") : "";
  const period = currentTime ? (hour24 < 12 ? "AM" : "PM") : "";
  const minutes = [...new Set([...Array.from({ length: 12 }, (_, index) =>
    String(index * 5).padStart(2, "0")), minute])].sort();
  function choose(nextHour: string, nextMinute: string, nextPeriod: string) {
    const converted = Number(nextHour) % 12 + (nextPeriod === "PM" ? 12 : 0);
    changeTime(`${String(converted).padStart(2, "0")}:${nextMinute}`);
  }
  return <section className="outing-form-step outing-schedule-step">
    <div className="outing-step-heading">
      <span className="outing-eyebrow outing-eyebrow--lavender">STATION 04 / 07 · SCHEDULE</span>
      <h2>Date and time</h2>
    </div>
    <div className="outing-schedule-fields">
      <div className={`outing-field ${errors.date ? "has-error" : ""}`} data-field="date">
        <label htmlFor="outing-date">Outing date</label>
        <button id="outing-date" type="button" className="outing-picker-trigger"
          aria-expanded={open} aria-controls="outing-picker-panel" onClick={() => show("date")}>
          {date ? new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric" }) : "Choose date"}
          <span aria-hidden="true">▦</span>
        </button>
        {errors.date && <span className="outing-field-error">{errors.date}</span>}
      </div>
      <div className="outing-date-time-grid">
        {(["start", "end"] as const).map((part) => <div key={part}
          className={`outing-field ${errors[part === "start" ? "startTime" : "endTime"] ? "has-error" : ""}`}
          data-field={part === "start" ? "startTime" : "endTime"}>
          <label htmlFor={`outing-${part}-time`}>{part === "start" ? "Start" : "End"} time <span>· Cairo</span></label>
          <button id={`outing-${part}-time`} type="button" className="outing-picker-trigger"
            aria-expanded={open && editing === part} aria-controls="outing-picker-panel" onClick={() => show(part)}>
            {displayTime(part === "start" ? startTime : endTime)} <span aria-hidden="true">⌄</span>
          </button>
          {part === "end" && date && endTime && formData.endAt.split("T")[0] > date &&
            <span className="outing-next-day">Ends the next day</span>}
          {errors[part === "start" ? "startTime" : "endTime"] &&
            <span className="outing-field-error">{errors[part === "start" ? "startTime" : "endTime"]}</span>}
        </div>)}
      </div>
    </div>
    {open && <div id="outing-picker-panel" className="outing-picker-panel">
      <div className="outing-picker-calendar">
        <div className="outing-picker-month">
          <button type="button" aria-label="Previous month" onClick={() => setMonthOffset((value) => value - 1)}>‹</button>
          <strong>{month.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</strong>
          <button type="button" aria-label="Next month" onClick={() => setMonthOffset((value) => value + 1)}>›</button>
        </div>
        <div className="outing-picker-days">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}
          {days.map((day, index) => day
            ? <button key={dateValue(day)} type="button" disabled={dateValue(day) < todayValue}
                className={date === dateValue(day) ? "is-selected" : ""}
                aria-label={day.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                aria-pressed={date === dateValue(day)} onClick={() => changeDate(dateValue(day))}>{day.getDate()}</button>
            : <span key={`empty-${index}`} />)}
        </div>
        <div className="outing-picker-shortcuts">
          <button type="button" onClick={() => { changeDate(todayValue); setMonthOffset(0); }}>Today</button>
          <button type="button" onClick={() => { changeDate(tomorrowValue); setMonthOffset(0); }}>Tomorrow</button>
        </div>
      </div>
      <div className="outing-picker-time">
        <div className="outing-picker-time-heading">
          <strong>Time</strong>
          <div role="group" aria-label="Choose time to edit">
            <button type="button" className={editing === "start" ? "is-selected" : ""} onClick={() => setEditing("start")}>Start</button>
            <button type="button" className={editing === "end" ? "is-selected" : ""} onClick={() => setEditing("end")}>End</button>
          </div>
        </div>
        <div className="outing-picker-wheels">
          <TimeColumn title="Hour" values={Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0"))}
            selected={hour} onSelect={(value) => choose(value, minute, period || "AM")} />
          <TimeColumn title="Minute" values={minutes} selected={currentTime ? minute : ""}
            onSelect={(value) => choose(hour || "12", value, period || "AM")} />
          <TimeColumn title="AM / PM" values={["AM", "PM"]} selected={period}
            onSelect={(value) => choose(hour || "12", minute, value)} />
        </div>
        <p>Times are in Cairo.</p>
      </div>
      <div className="outing-picker-actions"><button type="button" onClick={() => setOpen(false)}>Done</button></div>
    </div>}
  </section>;
}
export default DateTimeStep;
