function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Converts an ISO date-time from the API into the local value expected by an
 * <input type="datetime-local"> control.
 */
export function isoToLocalDateTime(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return [
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  ].join("T");
}

/**
 * Converts a local <input type="datetime-local"> value into the ISO date-time
 * string accepted by the backend.
 */
export function localDateTimeToIso(value: string): string | null {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  return date.toISOString();
}

export function formatAnnouncementDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
