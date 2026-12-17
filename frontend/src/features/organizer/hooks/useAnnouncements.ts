import { useCallback, useEffect, useState } from "react";

import {
  closeAnnouncement,
  deleteAnnouncement,
  getAnnouncementsOverview,
  publishAnnouncement,
  withdrawAnnouncement,
} from "../api/announcements.api";

import type {
  Announcement,
  AnnouncementLifecycleState,
} from "../types/announcement.types";

import { getApiError } from "../../../shared/utils/getErrorMessage";

export type AnnouncementAction =
  | "publish"
  | "close"
  | "withdraw"
  | "delete";

export interface PendingAnnouncementAction {
  id: string;
  action: AnnouncementAction;
}

const ACTION_PAST_TENSE: Record<
  Exclude<AnnouncementAction, "delete">,
  string
> = {
  publish: "published",
  close: "closed",
  withdraw: "withdrawn",
};

function useAnnouncements(state?: AnnouncementLifecycleState) {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [totalSaves, setTotalSaves] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingAction, setPendingAction] =
    useState<PendingAnnouncementAction | null>(null);

  const fetchAnnouncements = useCallback(
    async (options?: { showLoading?: boolean }): Promise<void> => {
      const showLoading = options?.showLoading ?? true;

      if (showLoading) setIsLoading(true);

      setError(null);

      try {
        const data = await getAnnouncementsOverview(
          state ? { state } : undefined
        );

        setAnnouncements(data.announcements);
        setTotalSaves(data.totalSaves);
      } catch (err) {
        setError(getApiError(err).message);
      } finally {
        if (showLoading) setIsLoading(false);
      }
    },
    [state]
  );

  const runAction = useCallback(
    async (
      id: string,
      action: AnnouncementAction
    ): Promise<boolean> => {
      setPendingAction({ id, action });
      setError(null);
      setNotice(null);

      try {
        if (action === "delete") {
          await deleteAnnouncement(id);

          setAnnouncements((prev) =>
            prev.filter((announcement) => announcement.id !== id)
          );
          setNotice("Announcement deleted.");
        } else {
          let updated: Announcement;

          if (action === "publish") {
            updated = await publishAnnouncement(id);
          } else if (action === "close") {
            updated = await closeAnnouncement(id);
          } else {
            updated = await withdrawAnnouncement(id);
          }

          setAnnouncements((prev) =>
            prev.map((announcement) =>
              announcement.id === id ? updated : announcement
            )
          );
          setNotice(`Announcement ${ACTION_PAST_TENSE[action]}.`);
        }

        // Keep the list in sync with the server ordering and any derived data.
        await fetchAnnouncements({ showLoading: false });

        return true;
      } catch (err) {
        setError(getApiError(err).message);
        return false;
      } finally {
        setPendingAction(null);
      }
    },
    [fetchAnnouncements]
  );

  const publish = useCallback(
    (id: string) => runAction(id, "publish"),
    [runAction]
  );

  const close = useCallback(
    (id: string) => runAction(id, "close"),
    [runAction]
  );

  const withdraw = useCallback(
    (id: string) => runAction(id, "withdraw"),
    [runAction]
  );

  const remove = useCallback(
    (id: string) => runAction(id, "delete"),
    [runAction]
  );

  const clearNotice = useCallback(() => {
    setNotice(null);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchAnnouncements();
    });
  }, [fetchAnnouncements]);

  return {
    announcements,
    totalSaves,
    isLoading,
    error,
    notice,
    pendingAction,
    publish,
    close,
    withdraw,
    remove,
    clearNotice,
    refetch: fetchAnnouncements,
  };
}

export default useAnnouncements;
