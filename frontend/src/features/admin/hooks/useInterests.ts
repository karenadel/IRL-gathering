import { useCallback, useEffect, useRef, useState } from "react";

import { listAdminInterests } from "../api/admin.api";
import type { AdminInterest } from "../types/admin.types";
import { getApiError } from "../../../shared/utils/getErrorMessage";

function useInterests() {
  const [interests, setInterests] = useState<AdminInterest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const requestIdRef = useRef(0);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    const run = async () => {
      if (!hasLoadedRef.current) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }
      setError(null);

      try {
        const data = await listAdminInterests();

        if (requestIdRef.current !== requestId) return;

        setInterests(data);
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
      if (requestIdRef.current === requestId) requestIdRef.current += 1;
    };
  }, [refreshKey]);

  const refetch = useCallback(() => {
    setRefreshKey((key) => key + 1);
  }, []);

  return {
    interests,
    isLoading,
    isRefreshing,
    error,
    refetch,
  };
}

export default useInterests;
