import { useCallback, useEffect, useRef, useState } from "react";

import {
  listAccountSanctions,
  revokeAccountSanction,
} from "../api/admin.api";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import type { AccountSanction } from "../types/admin.types";

function useAccountSanctions(userId: string | null) {
  const [sanctions, setSanctions] = useState<AccountSanction[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingRevokeId, setPendingRevokeId] = useState<string | null>(null);
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const requestIdRef = useRef(0);

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    const run = async () => {
      if (!userId) {
        setSanctions([]);
        setError(null);
        setFetchedAt(null);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const data = await listAccountSanctions(userId, "all");
        if (requestIdRef.current === requestId) {
          setSanctions(data);
          setFetchedAt(Date.now());
        }
      } catch (err) {
        if (requestIdRef.current === requestId) {
          setError(getApiError(err).message);
        }
      } finally {
        if (requestIdRef.current === requestId) setIsLoading(false);
      }
    };

    queueMicrotask(() => {
      void run();
    });

    return () => {
      // Invalidate this request if the effect reruns or the component unmounts.
      if (requestIdRef.current === requestId) requestIdRef.current += 1;
    };
  }, [userId, refreshKey]);

  const refetch = useCallback(() => {
    setRefreshKey((key) => key + 1);
  }, []);

  const revoke = useCallback(async (sanctionId: string): Promise<boolean> => {
    setPendingRevokeId(sanctionId);
    setActionError(null);

    try {
      await revokeAccountSanction(sanctionId);
      setRefreshKey((key) => key + 1);
      return true;
    } catch (err) {
      setActionError(getApiError(err).message);
      return false;
    } finally {
      setPendingRevokeId(null);
    }
  }, []);

  return {
    sanctions,
    isLoading,
    error,
    actionError,
    pendingRevokeId,
    fetchedAt,
    revoke,
    refetch,
    clearActionError: () => setActionError(null),
  };
}

export default useAccountSanctions;
