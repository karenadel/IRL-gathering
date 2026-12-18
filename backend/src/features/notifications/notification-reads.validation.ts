import { AppError } from "../../shared/errors";

export function notificationKey(id: string) {
  // A badge is awarded once; its displayed award date must not create a new alert.
  return id.replace(/^(badge:\d+):.*$/, "$1");
}

export function notificationReadsFrom(body: unknown, userId: number, now = Date.now()) {
  const fields = body as Record<string, unknown> | null;
  if (!fields || typeof fields !== "object" || Array.isArray(fields) ||
      Object.keys(fields).some(key => !["userId", "notifications"].includes(key)) ||
      typeof fields.userId !== "string" || !Array.isArray(fields.notifications) ||
      fields.notifications.length < 1 || fields.notifications.length > 200) {
    throw new AppError(400, "VALIDATION_ERROR", "Provide userId and 1–200 notification reads");
  }
  if (fields.userId !== String(userId)) throw new AppError(409, "NOTIFICATION_OWNER_CHANGED", "The signed-in account changed");
  const reads = new Map<string, number>();
  for (const value of fields.notifications) {
    const row = value as Record<string, unknown> | null;
    if (!row || typeof row !== "object" || Array.isArray(row) ||
        Object.keys(row).some(key => !["id", "readAt"].includes(key)) ||
        typeof row.id !== "string" || !row.id.length || row.id.length > 255 || row.id.trim() !== row.id ||
        (row.readAt !== undefined && (typeof row.readAt !== "number" || !Number.isFinite(row.readAt) || row.readAt < 0))) {
      throw new AppError(400, "VALIDATION_ERROR", "Notification reads need a valid id and optional readAt timestamp");
    }
    const id = notificationKey(row.id);
    const readAt = Math.min(typeof row.readAt === "number" ? row.readAt : now, now);
    reads.set(id, Math.min(reads.get(id) ?? readAt, readAt));
  }
  return [...reads].map(([id, readAt]) => ({ id, readAt: new Date(readAt) }));
}
