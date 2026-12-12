import { useCallback, useEffect, useRef, useState } from "react";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import { listPlatformSanctions } from "../api/admin.api";
import type { AccountSanction } from "../types/admin.types";

/**
 * Reads the platform-wide sanction feed. The moderation endpoint returns every
 * sanction when `userId` is omitted, so the history tab can show warnings,
 * suspensions, bans and reversals without loading each account separately.
 */
function usePlatformSanctions() {
  const [sanctions, setSanctions] = useState<AccountSanction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const requestIdRef = useRef(0);

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    const run = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const nextSanctions = await listPlatformSanctions("all");

        if (requestIdRef.current !== requestId) return;

        setSanctions(nextSanctions);
      } catch (err) {
        if (requestIdRef.current === requestId) {
          setError(getApiError(err).message);
        }
      } finally {
        if (requestIdRef.current === requestId) {
          setIsLoading(false);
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

  return { sanctions, isLoading, error, refetch };
}

export default usePlatformSanctions;
