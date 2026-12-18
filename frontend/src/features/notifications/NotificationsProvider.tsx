import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "../auth/hooks/useAuth";
import { listMyStaffInvitations } from "../admin/api/staff-invitations.api";
import { listModeratorRequests } from "../admin/api/admin.api";
import { listReports } from "../reports/api/reports.api";
import { getEarnedBadges, getStudentQuests } from "../quests/api/quests.api";
import { NotificationContext, type WorkspaceNotification } from "./notification-context";
import api from "../../api/client";
import { notificationExpired, parseReadNotifications, READ_NOTIFICATION_LIFETIME, type ReadNotifications } from "./notification-read";

const storageKey = (id: string) => `irl.notifications.read.${id}`;
function readSeen(id: string): ReadNotifications {
  try {
    return parseReadNotifications(localStorage.getItem(storageKey(id)));
  } catch { return {}; }
}

export default function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const id = user?.id;
  const role = user?.role;
  const enabled = Boolean(id && user?.emailVerified && user.accountState === "active");
  const version = useRef(0);
  const invalidate = useCallback(() => { version.current++; }, []);
  const [now, setNow] = useState(Date.now);
  const [state, setState] = useState<{ owner?: string; items: WorkspaceNotification[]; seen: ReadNotifications; loading: boolean; error: string | null }>({ items: [], seen: {}, loading: false, error: null });
  useEffect(() => {
    const current = Date.now();
    const expiries = Object.values(state.seen).map(time => time + READ_NOTIFICATION_LIFETIME).filter(time => time > current);
    if (!expiries.length) return;
    const timeout = window.setTimeout(() => setNow(Date.now()), Math.min(...expiries) - current);
    return () => clearTimeout(timeout);
  }, [state.seen, now]);
  const refresh = useCallback(async () => {
    if (!enabled || !id) return;
    const request = ++version.current;
    setState(old => ({ owner: id, items: old.owner === id ? old.items : [], seen: { ...readSeen(id), ...(old.owner === id ? old.seen : {}) }, loading: true, error: null }));
    const results = await Promise.allSettled([
      listMyStaffInvitations(),
      role === "student" ? getStudentQuests() : Promise.resolve(null),
      role === "student" ? getEarnedBadges() : Promise.resolve([]),
      role === "student" ? api.get<{ notifications: WorkspaceNotification[] }>("/outings/memories/notifications").then(response => response.data.notifications) : Promise.resolve([]),
      role === "student" ? api.get<{ notifications: WorkspaceNotification[] }>("/outings/participation/notifications").then(response => response.data.notifications) : Promise.resolve([]),
      role === "administrator" ? listModeratorRequests("pending") : Promise.resolve([]),
      role === "administrator" || role === "moderator" ? listReports("pending", 1).then(page => page.reports) : Promise.resolve([]),
    ]);
    if (request !== version.current) return;
    setNow(Date.now());
    const items: WorkspaceNotification[] = [];
    const [invitations, quests, badges, memories, joins, modRequests, reports] = results;
    if (joins.status === "fulfilled") items.push(...joins.value);
    if (memories.status === "fulfilled") items.push(...memories.value);
    if (modRequests.status === "fulfilled") for (const modReq of modRequests.value) {
      items.push({ id: `moderator-request:${modReq.userId}`, kind: "moderator_request", title: "Moderator application", detail: `${modReq.fullName} (${modReq.email}) applied to join as a moderator.`, href: "/admin/staff", date: modReq.requestedAt });
    }
    if (reports.status === "fulfilled") for (const report of reports.value) {
      items.push({
        id: `report:${report.id}`,
        kind: "moderation_report",
        title: `Pending ${report.targetType} report`,
        detail: report.target?.label ? `${report.target.label} · ${report.severity} severity` : report.reason,
        href: role === "administrator" ? "/admin/reports" : "/moderator/reports",
        date: report.submittedAt,
      });
    }
    if (invitations.status === "fulfilled") for (const invite of invitations.value) {
      if (invite.status !== "pending") continue;
      items.push({ id: `invitation:${invite.id}`, kind: "invitation", title: "Staff invitation", detail: `${invite.invitedBy.fullName} invited you as ${invite.proposedRole === "administrator" ? "an administrator" : "a moderator"}.`, href: "/invitations", date: invite.createdAt });
    }
    if (quests.status === "fulfilled" && quests.value) for (const quest of quests.value.quests) {
      if (!quest.canComplete && !quest.completed) continue;
      items.push({ id: `quest:${quest.id}:${quest.completed ? "completed" : "ready"}`, kind: "quest", title: quest.completed ? "Quest completed" : "Quest ready to claim", detail: `${quest.name} · ${quest.rewardPoints} points`, href: "/student/quests", date: null });
    }
    if (badges.status === "fulfilled") for (const badge of badges.value) {
      items.push({ id: `badge:${badge.id}:${badge.earnedAt}`, kind: "badge", title: "Badge earned", detail: badge.name, href: "/student/quests", date: badge.earnedAt });
    }
    items.sort((a, b) => (b.date ? new Date(b.date).getTime() : 0) - (a.date ? new Date(a.date).getTime() : 0) || a.id.localeCompare(b.id));
    setState(old => ({ owner: id, items, seen: { ...readSeen(id), ...(old.owner === id ? old.seen : {}) }, loading: false, error: results.some(result => result.status === "rejected") ? "Some notifications could not be loaded." : null }));
  }, [id, role, enabled]);
  useEffect(() => {
    const update = () => { if (document.visibilityState === "visible") void refresh(); };
    void Promise.resolve().then(update);
    const interval = window.setInterval(update, 60_000);
    window.addEventListener("focus", update);
    window.addEventListener("irl:notifications-refresh", update);
    const storage = (event: StorageEvent) => {
      if (id && event.key === storageKey(id)) {
        setNow(Date.now());
        setState(old => ({ ...old, seen: readSeen(id) }));
      }
    };
    window.addEventListener("storage", storage);
    return () => { invalidate(); clearInterval(interval); window.removeEventListener("focus", update); window.removeEventListener("irl:notifications-refresh", update); window.removeEventListener("storage", storage); };
  }, [id, refresh, invalidate]);
  const visible = enabled && state.owner === id;
  const items = visible ? state.items.filter(item => !notificationExpired(state.seen[item.id], now)) : [];
  const seen = new Set(visible ? Object.keys(state.seen) : []);
  const markRead = (ids: string[]) => {
    if (!id) return;
    const readAt = Date.now();
    setNow(readAt);
    const next = { ...readSeen(id), ...(state.owner === id ? state.seen : {}) };
    for (const notificationId of ids) if (next[notificationId] === undefined) next[notificationId] = readAt;
    try { localStorage.setItem(storageKey(id), JSON.stringify(next)); } catch { /* Keep read state for this session. */ }
    setState(old => ({ ...old, seen: next }));
  };
  return <NotificationContext.Provider value={{ items, unread: new Set(items.filter(item => !seen.has(item.id)).map(item => item.id)), loading: visible && state.loading, error: visible ? state.error : null, refresh: () => void refresh(), markRead }}>{children}</NotificationContext.Provider>;
}
