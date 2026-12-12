import { useCallback, useEffect, useRef, useState } from "react";

import {
  decideModeratorRequest,
  listModeratorRequests,
} from "../api/admin.api";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import type {
  ModeratorDecision,
  ModeratorStaff,
  ModeratorStatusFilter,
} from "../types/admin.types";

interface UseModeratorRequestsOptions {
  /** Set to false to skip fetching, for example on a different tab. */
  enabled?: boolean;
}

function useModeratorRequests(
  status: ModeratorStatusFilter,
  options: UseModeratorRequestsOptions = {}
) {
  const enabled = options.enabled ?? true;

  const [requests, setRequests] = useState<ModeratorStaff[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const requestIdRef = useRef(0);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    const run = async () => {
      if (!enabled) {
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }

      if (!hasLoadedRef.current) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setError(null);

      try {
        const applications = await listModeratorRequests(status);

        if (requestIdRef.current !== requestId) return;

        setRequests(applications);
        hasLoadedRef.current = true;
      } catch (err) {
        if (requestIdRef.current !== requestId) return;

        setError(getApiError(err).message);
      } finally {
        if (requestIdRef.current === requestId) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    };

    queueMicrotask(() => {
      void run();
    });

    return () => {
      // Invalidate this request if the effect reruns or the component unmounts.
      if (requestIdRef.current === requestId) requestIdRef.current += 1;
    };
  }, [enabled, status, refreshKey]);

  const refetch = useCallback(() => {
    setRefreshKey((key) => key + 1);
  }, []);

  const decide = useCallback(
    async (
      userId: string,
      decision: ModeratorDecision
    ): Promise<boolean> => {
      setPendingUserId(userId);
      setActionError(null);

      try {
        await decideModeratorRequest(userId, decision);
        setRefreshKey((key) => key + 1);
        return true;
      } catch (err) {
        setActionError(getApiError(err).message);
        return false;
      } finally {
        setPendingUserId(null);
      }
    },
    []
  );

  return {
    requests,
    isLoading,
    isRefreshing,
    error,
    actionError,
    pendingUserId,
    decide,
    refetch,
    clearActionError: () => setActionError(null),
  };
}

export default useModeratorRequests;
