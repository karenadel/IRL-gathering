import { useCallback, useEffect, useRef, useState } from "react";

import { listAccountsPage } from "../../admin/api/admin.api";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { listModerationSanctions } from "../api/moderator.api";

export interface ModeratorOverviewStats {
  totalAccounts: number;
  restrictedAccounts: number;
  activeSanctions: number;
}

/**
 * Live moderation totals for the moderator dashboard. The moderation API
 * returns a `total` for every account filter, so the cards stay accurate
 * without paging the whole directory into the browser.
 */
function useModeratorOverviewStats() {
  const [stats, setStats] = useState<ModeratorOverviewStats | null>(null);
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
        const [allAccounts, suspended, banned, activeSanctions] =
          await Promise.all([
            listAccountsPage({ role: "all", state: "all" }),
            listAccountsPage({ role: "all", state: "suspended" }),
            listAccountsPage({ role: "all", state: "banned" }),
            listModerationSanctions("active"),
          ]);

        if (requestIdRef.current !== requestId) return;

        setStats({
          totalAccounts: allAccounts.total,
          restrictedAccounts: suspended.total + banned.total,
          activeSanctions: activeSanctions.length,
        });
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

  return { stats, isLoading, error, refetch };
}

export default useModeratorOverviewStats;
