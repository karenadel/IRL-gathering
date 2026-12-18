import api, { getSharedData } from "../../api/client";
import { mergeReadNotifications, type ReadNotifications } from "./notification-read";

export interface NotificationReadState {
  userId: string;
  read: ReadNotifications;
  serverNow: number;
}
export const getNotificationReads = () => getSharedData<NotificationReadState>("/notifications/read-state", 0);

export async function saveNotificationReads(userId: string, reads: ReadNotifications): Promise<NotificationReadState | null> {
  const entries = Object.entries(mergeReadNotifications(reads));
  let saved: NotificationReadState | null = null;
  let combined: ReadNotifications = {};
  for (let start = 0; start < entries.length; start += 200) {
    const response = await api.patch<NotificationReadState>("/notifications/read-state", {
      userId, notifications: entries.slice(start, start + 200).map(([id, readAt]) => ({ id, readAt })),
    });
    combined = mergeReadNotifications(combined, response.data.read);
    saved = { ...response.data, read: combined };
  }
  return saved;
}
