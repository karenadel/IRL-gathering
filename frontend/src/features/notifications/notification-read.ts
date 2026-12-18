export const READ_NOTIFICATION_LIFETIME = 5 * 60 * 1000;
export type ReadNotifications = Record<string, number>;

export function notificationKey(id: string) {
  return id.replace(/^(badge:\d+):.*$/, "$1");
}

// First read wins, including when a stale tab/server response arrives later.
export function mergeReadNotifications(...sources: ReadNotifications[]): ReadNotifications {
  const reads = new Map<string, number>();
  for (const source of sources) for (const [rawId, time] of Object.entries(source)) {
    if (!rawId.length || rawId.length > 255 || !Number.isFinite(time) || time < 0) continue;
    const id = notificationKey(rawId);
    reads.set(id, Math.min(reads.get(id) ?? time, time));
  }
  return Object.fromEntries(reads);
}

export function unsyncedReads(local: ReadNotifications, remote: ReadNotifications): ReadNotifications {
  const known = mergeReadNotifications(remote);
  return Object.fromEntries(Object.entries(mergeReadNotifications(local)).filter(([id, time]) => known[id] === undefined || time < known[id]));
}

export function parseReadNotifications(raw: string | null): ReadNotifications {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    // Previously read notifications have already exhausted their display time.
    if (Array.isArray(value)) return mergeReadNotifications(Object.fromEntries(value.filter(id => typeof id === "string").map(id => [id, 0])));
    if (!value || typeof value !== "object") return {};
    return mergeReadNotifications(Object.fromEntries(Object.entries(value).filter(([, time]) => typeof time === "number" && Number.isFinite(time) && time >= 0)));
  } catch { return {}; }
}

export function notificationExpired(readAt: number | undefined, now: number) {
  return readAt !== undefined && now >= readAt + READ_NOTIFICATION_LIFETIME;
}
