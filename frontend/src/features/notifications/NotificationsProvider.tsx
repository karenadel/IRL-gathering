import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createRefreshCoordinator } from "../../shared/utils/refresh-coordinator";
import { useAuth } from "../auth/hooks/useAuth";
import { listMyStaffInvitations } from "../admin/api/staff-invitations.api";
import { listModeratorRequests } from "../admin/api/admin.api";
import { listReports } from "../reports/api/reports.api";
import { getEarnedBadges, getStudentQuests } from "../quests/api/quests.api";
import {
  NotificationContext,
  type WorkspaceNotification,
} from "./notification-context";
import api from "../../api/client";
import {
  getNotificationReads,
  saveNotificationReads,
} from "./notification-reads.api";
import {
  mergeReadNotifications,
  notificationExpired,
  notificationKey,
  parseReadNotifications,
  READ_NOTIFICATION_LIFETIME,
  unsyncedReads,
  type ReadNotifications,
} from "./notification-read";

const storageKey = (id: string) => `irl.notifications.read.${id}`;
function readSeen(id: string): ReadNotifications {
  try {
    return parseReadNotifications(localStorage.getItem(storageKey(id)));
  } catch {
    return {};
  }
}
function persistSeen(id: string, reads: ReadNotifications) {
  const next = mergeReadNotifications(readSeen(id), reads);
  try {
    const encoded = JSON.stringify(
      Object.fromEntries(
        Object.entries(next).sort(([a], [b]) => a.localeCompare(b)),
      ),
    );
    if (localStorage.getItem(storageKey(id)) !== encoded)
      localStorage.setItem(storageKey(id), encoded);
  } catch {
    /* Server history remains authoritative if browser storage is unavailable. */
  }
  return next;
}
type Ledger = { owner?: string; read: ReadNotifications };

export default function NotificationsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { user } = useAuth();
  const id = user?.id,
    role = user?.role;
  const enabled = Boolean(
    id && user?.emailVerified && user.accountState === "active",
  );
  const version = useRef(0),
    owner = useRef<string | undefined>(id),
    clockOffset = useRef(0);
  const local = useRef<Ledger>({ read: {} }),
    remote = useRef<Ledger>({ read: {} });
  const [now, setNow] = useState(0);
  const [state, setState] = useState<{
    owner?: string;
    items: WorkspaceNotification[];
    seen: ReadNotifications;
    loading: boolean;
    error: string | null;
  }>({ items: [], seen: {}, loading: false, error: null });
  const invalidate = useCallback(() => {
    version.current++;
  }, []);

  const remember = useCallback(
    (reads: ReadNotifications = {}) => {
      if (!id) return {};
      const seen = persistSeen(
        id,
        mergeReadNotifications(
          local.current.owner === id ? local.current.read : {},
          reads,
        ),
      );
      local.current = { owner: id, read: seen };
      return seen;
    },
    [id],
  );
  const acceptClock = useCallback((serverNow: number) => {
    clockOffset.current = serverNow - Date.now();
    setNow((previous) => Math.max(previous, serverNow));
  }, []);
  const synchronize = useCallback(
    async (reads: ReadNotifications) => {
      if (!id || owner.current !== id || !Object.keys(reads).length) return;
      try {
        const result = await saveNotificationReads(id, reads);
        if (owner.current !== id || !result || result.userId !== id) return;
        remote.current = {
          owner: id,
          read: mergeReadNotifications(
            remote.current.owner === id ? remote.current.read : {},
            result.read,
          ),
        };
        const seen = remember(result.read);
        acceptClock(result.serverNow);
        setState((old) => (old.owner === id ? { ...old, seen } : old));
      } catch {
        // Keep the local first-read timestamp and retry its upload on refresh.
        if (owner.current === id)
          setState((old) =>
            old.owner === id
              ? {
                  ...old,
                  error: "Notification updates couldn't sync. Please retry.",
                }
              : old,
          );
      }
    },
    [id, remember, acceptClock],
  );

  useEffect(() => {
    const current = Date.now() + clockOffset.current;
    const expiries = Object.values(state.seen)
      .map((time) => time + READ_NOTIFICATION_LIFETIME)
      .filter((time) => time > current);
    if (!expiries.length) return;
    const timeout = window.setTimeout(
      () =>
        setNow((previous) =>
          Math.max(previous, Date.now() + clockOffset.current),
        ),
      Math.min(2_147_483_647, Math.min(...expiries) - current),
    );
    return () => clearTimeout(timeout);
  }, [state.seen, now]);

  const refresh = useCallback(async () => {
    if (!enabled || !id || owner.current !== id) return;
    const request = ++version.current;
    const seen = remember();
    setState((old) => ({
      owner: id,
      items: old.owner === id ? old.items : [],
      seen,
      loading: true,
      error: null,
    }));
    const results = await Promise.allSettled([
      listMyStaffInvitations(),
      role === "student" ? getStudentQuests(id) : Promise.resolve(null),
      role === "student" ? getEarnedBadges(id) : Promise.resolve([]),
      role === "student"
        ? api
            .get<{
              notifications: WorkspaceNotification[];
            }>("/outings/memories/notifications")
            .then((response) => response.data.notifications)
        : Promise.resolve([]),
      role === "student"
        ? api
            .get<{
              notifications: WorkspaceNotification[];
            }>("/outings/participation/notifications")
            .then((response) => response.data.notifications)
        : Promise.resolve([]),
      role === "student"
        ? api
            .get<{
              notifications: WorkspaceNotification[];
            }>("/outings/carpool/notifications")
            .then((response) => response.data.notifications)
        : Promise.resolve([]),
      role === "student"
        ? api.get<{ notifications: WorkspaceNotification[] }>("/outings/reviews/notifications")
            .then((response) => response.data.notifications)
        : Promise.resolve([]),
      role === "administrator"
        ? listModeratorRequests("pending")
        : Promise.resolve([]),
      role === "administrator" || role === "moderator"
        ? listReports("pending", 1).then((page) => page.reports)
        : Promise.resolve([]),
      getNotificationReads(),
    ]);
    if (request !== version.current || owner.current !== id) return;
    const [
      invitations,
      quests,
      badges,
      memories,
      joins,
      carpool,
      reviews,
      modRequests,
      reports,
      receipt,
    ] = results;
    if (receipt.status !== "fulfilled" || receipt.value.userId !== id) {
      // Never display old server events as new while read history is unavailable.
      const known = remember();
      setState((old) => ({
        owner: id,
        items: old.owner === id ? old.items : [],
        seen: known,
        loading: false,
        error: "Notifications couldn't be loaded. Please retry.",
      }));
      return;
    }
    acceptClock(receipt.value.serverNow);
    remote.current = {
      owner: id,
      read: mergeReadNotifications(
        remote.current.owner === id ? remote.current.read : {},
        receipt.value.read,
      ),
    };
    const merged = remember(remote.current.read);
    const items: WorkspaceNotification[] = [];
    if (joins.status === "fulfilled") items.push(...joins.value);
    if (carpool.status === "fulfilled") items.push(...carpool.value);
    if (memories.status === "fulfilled") items.push(...memories.value);
    if (reviews.status === "fulfilled") items.push(...reviews.value);
    if (modRequests.status === "fulfilled")
      for (const modReq of modRequests.value) {
        items.push({
          id: `moderator-request:${modReq.userId}`,
          kind: "moderator_request",
          title: "Moderator application",
          detail: `${modReq.fullName} (${modReq.email}) applied to join as a moderator.`,
          href: "/admin/staff",
          date: modReq.requestedAt,
        });
      }
    if (reports.status === "fulfilled")
      for (const report of reports.value) {
        items.push({
          id: `report:${report.id}`,
          kind: "moderation_report",
          title: `Pending ${report.targetType} report`,
          detail: report.target?.label
            ? `${report.target.label} · ${report.severity} severity`
            : report.reason,
          href:
            role === "administrator" ? "/admin/reports" : "/moderator/reports",
          date: report.submittedAt,
        });
      }
    if (invitations.status === "fulfilled")
      for (const invite of invitations.value) {
        if (invite.status !== "pending") continue;
        items.push({
          id: `invitation:${invite.id}`,
          kind: "invitation",
          title: "Staff invitation",
          detail: `${invite.invitedBy.fullName} invited you as ${invite.proposedRole === "administrator" ? "an administrator" : "a moderator"}.`,
          href: "/invitations",
          date: invite.createdAt,
        });
      }
    if (quests.status === "fulfilled" && quests.value)
      for (const quest of quests.value.quests) {
        if (!quest.canComplete && !quest.completed) continue;
        items.push({
          id: `quest:${quest.id}:${quest.completed ? "completed" : "ready"}`,
          kind: "quest",
          title: quest.completed ? "Quest completed" : "Quest ready to claim",
          detail: `${quest.name} · ${quest.rewardPoints} points`,
          href: "/student/quests?tab=quests",
          date: null,
        });
      }
    if (badges.status === "fulfilled")
      for (const badge of badges.value) {
        items.push({
          id: `badge:${badge.id}`,
          kind: "badge",
          title: "Badge earned",
          detail: badge.name,
          href: "/student/quests?tab=badges",
          date: badge.earnedAt,
        });
      }
    items.sort(
      (a, b) =>
        (b.date ? new Date(b.date).getTime() : 0) -
          (a.date ? new Date(a.date).getTime() : 0) || a.id.localeCompare(b.id),
    );
    setState({
      owner: id,
      items,
      seen: merged,
      loading: false,
      error: results.some((result) => result.status === "rejected")
        ? "Some notifications could not be loaded."
        : null,
    });
    void synchronize(unsyncedReads(merged, remote.current.read));
  }, [id, role, enabled, remember, acceptClock, synchronize]);

  const refreshRequests = useMemo(() => createRefreshCoordinator(), []);
  const requestRefresh = useCallback(
    (force = false) => {
      void refreshRequests.request(refresh, force).catch(() => {
        if (owner.current === id)
          setState((old) =>
            old.owner === id
              ? {
                  ...old,
                  loading: false,
                  error: "Notifications couldn't be loaded. Please retry.",
                }
              : old,
          );
      });
    },
    [refreshRequests, refresh, id],
  );

  useEffect(() => {
    owner.current = id;
    refreshRequests.reset();
    let stopped = false;
    let changedWhileHidden = false;
    let timer: number | undefined;
    const update = () => {
      if (document.visibilityState !== "visible") return;
      requestRefresh(changedWhileHidden);
      changedWhileHidden = false;
    };
    const changed = () => {
      changedWhileHidden = true;
      update();
    };
    const poll = () => {
      if (stopped) return;
      update();
      timer = window.setTimeout(poll, refreshRequests.delay());
    };
    void Promise.resolve().then(poll);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("irl:notifications-refresh", changed);
    const storage = (event: StorageEvent) => {
      if (id && owner.current === id && event.key === storageKey(id)) {
        const seen = remember(parseReadNotifications(event.newValue));
        setNow((previous) =>
          Math.max(previous, Date.now() + clockOffset.current),
        );
        setState((old) => (old.owner === id ? { ...old, seen } : old));
        void synchronize(
          unsyncedReads(
            seen,
            remote.current.owner === id ? remote.current.read : {},
          ),
        );
      }
    };
    window.addEventListener("storage", storage);
    return () => {
      stopped = true;
      invalidate();
      refreshRequests.reset();
      owner.current = undefined;
      clearTimeout(timer);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("irl:notifications-refresh", changed);
      window.removeEventListener("storage", storage);
    };
  }, [id, refreshRequests, requestRefresh, invalidate, remember, synchronize]);

  const visible = enabled && state.owner === id;
  const items = visible
    ? state.items.filter(
        (item) =>
          !notificationExpired(state.seen[notificationKey(item.id)], now),
      )
    : [];
  const unread = new Set(
    items
      .filter((item) => state.seen[notificationKey(item.id)] === undefined)
      .map((item) => item.id),
  );
  const markRead = (ids: string[]) => {
    if (!id || owner.current !== id) return;
    const readAt = Date.now() + clockOffset.current;
    const seen = remember(
      Object.fromEntries(ids.map((value) => [notificationKey(value), readAt])),
    );
    setNow((previous) => Math.max(previous, readAt));
    setState((old) => (old.owner === id ? { ...old, seen } : old));
    void synchronize(
      unsyncedReads(
        seen,
        remote.current.owner === id ? remote.current.read : {},
      ),
    );
  };
  return (
    <NotificationContext.Provider
      value={{
        items,
        unread,
        loading: visible && state.loading,
        error: visible ? state.error : null,
        refresh: requestRefresh,
        markRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}
