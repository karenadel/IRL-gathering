import api from "../../api/client";
import type { MyStaffInvitation } from "../admin/api/staff-invitations.api";
import type { getStudentQuests, EarnedBadge } from "../quests/api/quests.api";
import type { WorkspaceNotification } from "./notification-context";

type Result<T> = { status: "fulfilled"; value: T } | { status: "rejected" };
export interface StudentNotificationSources {
  invitations: Result<MyStaffInvitation[]>;
  quests: Result<Awaited<ReturnType<typeof getStudentQuests>>>;
  badges: Result<EarnedBadge[]>;
  memories: Result<WorkspaceNotification[]>;
  joins: Result<WorkspaceNotification[]>;
  carpool: Result<WorkspaceNotification[]>;
  cancellations?: Result<WorkspaceNotification[]>;
}

export async function getStudentNotificationSources(): Promise<StudentNotificationSources> {
  return (await api.get<StudentNotificationSources>("/notifications/student-sources")).data;
}

export async function notificationSource<T>(read: Promise<Result<T>>): Promise<T> {
  const result = await read;
  if (result.status !== "fulfilled") throw new Error("Notification source unavailable");
  return result.value;
}
