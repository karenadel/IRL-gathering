export const READ_NOTIFICATION_LIFETIME = 5 * 60 * 1000;
export type ReadNotifications = Record<string, number>;

export function parseReadNotifications(raw: string | null): ReadNotifications {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    // Previously read notifications have already exhausted their display time.
    if (Array.isArray(value)) return Object.fromEntries(value.filter(id => typeof id === "string").map(id => [id, 0]));
    if (!value || typeof value !== "object") return {};
    return Object.fromEntries(Object.entries(value).filter(([, time]) => typeof time === "number" && Number.isFinite(time) && time >= 0));
  } catch { return {}; }
}

export function notificationExpired(readAt: number | undefined, now: number) {
  return readAt !== undefined && now >= readAt + READ_NOTIFICATION_LIFETIME;
}
