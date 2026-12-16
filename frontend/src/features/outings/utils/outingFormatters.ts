export function formatOutingBudget(budgetPerPerson: string | null): string {
  if (budgetPerPerson === null) return "Free";
  const amount = Number(budgetPerPerson);
  if (!Number.isFinite(amount) || amount <= 0) return "Free";
  return `EGP ${amount}`;
}

export function formatOutingDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Date TBA";

  const datePart = date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
  const timePart = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  return `${datePart} · ${timePart}`;
}

export function formatOutingDateRange(startAt: string, endAt: string): {
  dateLabel: string;
  timeLabel: string;
} {
  const start = new Date(startAt);
  const end = new Date(endAt);

  if (Number.isNaN(start.getTime())) {
    return { dateLabel: "Date TBA", timeLabel: "Time TBA" };
  }

  const dateLabel = start.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const startTime = start.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  if (Number.isNaN(end.getTime())) {
    return { dateLabel, timeLabel: startTime };
  }

  const endTime = end.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });

  return {
    dateLabel,
    timeLabel: `${startTime} – ${endTime}`,
  };
}

export function formatAudienceLabel(audienceGender: string): string {
  switch (audienceGender) {
    case "female":
      return "Women only";
    case "male":
      return "Men only";
    default:
      return "All students";
  }
}

function yearName(year: number): string {
  if (year === 0) return "Foundation";
  return `Year ${year}`;
}

export function formatAcademicYearRange(
  minAcademicYear: number | null,
  maxAcademicYear: number | null,
): string {
  if (minAcademicYear === null || maxAcademicYear === null) {
    return "All academic years";
  }
  if (minAcademicYear === maxAcademicYear) {
    return yearName(minAcademicYear);
  }
  return `${yearName(minAcademicYear)} – ${yearName(maxAcademicYear)}`;
}

export function formatGenderPreference(audienceGender: string): string {
  switch (audienceGender) {
    case "female":
      return "Women only (Female)";
    case "male":
      return "Men only (Male)";
    case "all":
      return "All genders";
    default:
      return "Not specified";
  }
}

export function formatAcademicYearLabel(year: number | null): string {
  if (year === null || !Number.isFinite(year)) return "Year not specified";
  return yearName(year);
}

export function toLocalDateTimeInput(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";

  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function localDateToStartIso(dateStr: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return undefined;
  const [y, m, d] = dateStr.split("-").map(Number);
  const parsed = new Date(y, m - 1, d, 0, 0, 0, 0);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

export function localDateToEndIso(dateStr: string): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return undefined;
  const [y, m, d] = dateStr.split("-").map(Number);
  const parsed = new Date(y, m - 1, d, 23, 59, 59, 999);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}
