const THEME_COUNT = 6;

export function announcementTheme(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash % THEME_COUNT;
}

export function formatAnnouncementDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Date TBA";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatAnnouncementDeadline(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "Limited time";

  const diffMs = date.getTime() - Date.now();
  if (diffMs <= 0) return "Just ended";

  const hours = Math.ceil(diffMs / (60 * 60 * 1000));
  if (hours <= 24) return "Ends today";
  if (hours <= 48) return "Ends tomorrow";

  const days = Math.ceil(hours / 24);
  if (days <= 7) return `Ends in ${days} days`;

  return `Until ${date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  })}`;
}

export function safeHttpUrl(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}
