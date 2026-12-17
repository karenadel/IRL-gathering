import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useAuth } from "../auth/hooks/useAuth";
import { listMyStaffInvitations } from "../admin/api/staff-invitations.api";
import { getEarnedBadges, getStudentQuests } from "../quests/api/quests.api";
import { NotificationContext, type WorkspaceNotification } from "./notification-context";

const storageKey = (id: string) => `irl.notifications.read.${id}`;
function readSeen(id: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey(id)) ?? "[]");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch { return []; }
}

export default function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const id = user?.id;
  const role = user?.role;
  const enabled = Boolean(id && user?.emailVerified && user.accountState === "active");
  const version = useRef(0);
  const invalidate = useCallback(() => { version.current++; }, []);
  const [state, setState] = useState<{ owner?: string; items: WorkspaceNotification[]; seen: string[]; loading: boolean; error: string | null }>({ items: [], seen: [], loading: false, error: null });
  const refresh = useCallback(async () => {
    if (!enabled || !id) return;
    const request = ++version.current;
    setState(old => ({ owner: id, items: old.owner === id ? old.items : [], seen: readSeen(id), loading: true, error: null }));
    const results = await Promise.allSettled([
      listMyStaffInvitations(),
      role === "student" ? getStudentQuests() : Promise.resolve(null),
      role === "student" ? getEarnedBadges() : Promise.resolve([]),
    ]);
    if (request !== version.current) return;
    const items: WorkspaceNotification[] = [];
    const [invitations, quests, badges] = results;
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
    setState({ owner: id, items, seen: readSeen(id), loading: false, error: results.some(result => result.status === "rejected") ? "Some notifications could not be loaded." : null });
  }, [id, role, enabled]);
  useEffect(() => {
    const update = () => { if (document.visibilityState === "visible") void refresh(); };
    void Promise.resolve().then(update);
    const interval = window.setInterval(update, 60_000);
    window.addEventListener("focus", update);
    window.addEventListener("irl:notifications-refresh", update);
    const storage = (event: StorageEvent) => {
      if (id && event.key === storageKey(id)) setState(old => ({ ...old, seen: readSeen(id) }));
    };
    window.addEventListener("storage", storage);
    return () => { invalidate(); clearInterval(interval); window.removeEventListener("focus", update); window.removeEventListener("irl:notifications-refresh", update); window.removeEventListener("storage", storage); };
  }, [id, refresh, invalidate]);
  const visible = enabled && state.owner === id;
  const items = visible ? state.items : [];
  const seen = new Set(visible ? state.seen : []);
  const markRead = (ids: string[]) => {
    if (!id) return;
    const next = [...new Set([...readSeen(id), ...ids])].slice(-1000);
    try { localStorage.setItem(storageKey(id), JSON.stringify(next)); } catch { /* Reading still works if storage is unavailable. */ }
    setState(old => ({ ...old, seen: next }));
  };
  return <NotificationContext.Provider value={{ items, unread: new Set(items.filter(item => !seen.has(item.id)).map(item => item.id)), loading: visible && state.loading, error: visible ? state.error : null, refresh: () => void refresh(), markRead }}>{children}</NotificationContext.Provider>;
}
