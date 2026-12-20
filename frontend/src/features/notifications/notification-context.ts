import { createContext, useContext } from "react";

export interface WorkspaceNotification {
  id: string;
  kind: "invitation" | "quest" | "badge" | "memory_love" | "memory_comment" | "join_request" | "join_accepted" | "join_rejected" | "carpool_ride_offered" | "carpool_request" | "carpool_left" | "outing_cancelled" | "carpool_cancelled" | "moderator_request" | "moderation_report" | "announcement_report_decided" | "announcement_removed" | "student_venue_created" | "moderator_application_decided";
  title: string;
  detail: string;
  href: string | null;
  date: string | null;
}
export interface NotificationState {
  items: WorkspaceNotification[];
  unread: Set<string>;
  loading: boolean;
  error: string | null;
  refresh: (force?: boolean) => void;
  markRead: (ids: string[]) => void;
}
export const NotificationContext = createContext<NotificationState | null>(null);
export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) throw new Error("NotificationsProvider is required");
  return context;
}
export function refreshNotifications() {
  window.dispatchEvent(new Event("irl:notifications-refresh"));
}
