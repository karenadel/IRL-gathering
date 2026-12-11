import { useCallback, useEffect, useRef, useState } from "react";

import { listAccounts } from "../../admin/api/admin.api";
import type {
  AccountDirectoryEntry,
  AccountStateFilter,
  DirectoryRole,
} from "../../admin/types/admin.types";
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue";
import { getApiError } from "../../../shared/utils/getErrorMessage";

export type ModeratorRoleFilter = "all" | DirectoryRole;

interface UseModeratorAccountsOptions {
  search: string;
  role: ModeratorRoleFilter;
  state: AccountStateFilter;
}

/**
 * Account search for the moderator sanctions workspace. The backend endpoint
 * returns at most 50 accounts and excludes administrators.
 */
function useModeratorAccounts({
  search,
  role,
  state,
}: UseModeratorAccountsOptions) {
  const debouncedSearch = useDebouncedValue(search, 300);

  const [accounts, setAccounts] = useState<AccountDirectoryEntry[]>([]);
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
        const data = await listAccounts({
          search: debouncedSearch,
          role,
          state,
        });

        if (requestIdRef.current !== requestId) return;

        setAccounts(data);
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
  }, [debouncedSearch, role, state, refreshKey]);

  const refetch = useCallback(() => {
    setRefreshKey((key) => key + 1);
  }, []);

  return {
    accounts,
    isLoading,
    isRefreshing,
    error,
    refetch,
    appliedSearch: debouncedSearch.trim(),
  };
}

export default useModeratorAccounts;
