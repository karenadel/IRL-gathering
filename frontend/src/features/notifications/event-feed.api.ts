import api from "../../api/client";
import type { WorkspaceNotification } from "./notification-context";

export type NotificationFeedEvent = {
  id: string;
  kind: "announcement_report_decided" | "announcement_removed" | "student_venue_created" | "moderator_application_decided";
  title: string;
  occurredAt: string;
  href: string;
  decision?: string;
};

export async function getNotificationFeed(role: "organizer" | "moderator") {
  const response = await api.get<{ events: NotificationFeedEvent[] }>(`/notifications/${role}`);
  return response.data.events;
}

export function toWorkspaceNotification(event: NotificationFeedEvent): WorkspaceNotification {
  switch (event.kind) {
    case "announcement_report_decided":
      return {
        id: event.id, kind: event.kind, title: "Announcement report decided",
        detail: `${event.title} · ${event.decision === "dismissed" ? "Dismissed" : event.decision === "resolved" ? "Resolved" : "Decision recorded"}`,
        href: event.href, date: event.occurredAt,
      };
    case "announcement_removed":
      return {
        id: event.id, kind: event.kind, title: "Announcement removed",
        detail: event.title, href: event.href, date: event.occurredAt,
      };
    case "student_venue_created":
      return {
        id: event.id, kind: event.kind, title: "Student venue added",
        detail: event.title, href: event.href, date: event.occurredAt,
      };
    case "moderator_application_decided":
      return {
        id: event.id, kind: event.kind, title: "Moderator application",
        detail: event.decision === "approved" ? "Your application was approved." : "Your application was not approved.",
        href: event.href, date: event.occurredAt,
      };
  }
}
