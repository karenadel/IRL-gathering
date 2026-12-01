import { useCallback, useEffect, useState } from "react";

import { getAnnouncement } from "../api/announcements.api";

import type { Announcement } from "../types/announcement.types";

import { getApiError } from "../../../shared/utils/getErrorMessage";

function useAnnouncement(id: string | undefined) {
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAnnouncement = useCallback(async (): Promise<void> => {
    if (!id) {
      setAnnouncement(null);
      setError("Announcement not found.");
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      setAnnouncement(await getAnnouncement(id));
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchAnnouncement();
    });
  }, [fetchAnnouncement]);

  return {
    announcement,
    isLoading,
    error,
    refetch: fetchAnnouncement,
  };
}

export default useAnnouncement;
