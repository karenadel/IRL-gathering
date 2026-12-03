import { useCallback, useEffect, useRef, useState } from "react";

import { listAccounts } from "../api/admin.api";
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import type {
  AccountDirectoryEntry,
  AccountRoleFilter,
  AccountStateFilter,
} from "../types/admin.types";

interface UseAccountsOptions {
  search: string;
  role: AccountRoleFilter;
  state: AccountStateFilter;
}

function sortByName(
  left: AccountDirectoryEntry,
  right: AccountDirectoryEntry
): number {
  return left.fullName.localeCompare(right.fullName, undefined, {
    sensitivity: "base",
  });
}

function useAccounts({ search, role, state }: UseAccountsOptions) {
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
        const query = { search: debouncedSearch, state };

        const data =
          role === "all"
            ? (
                await Promise.all([
                  listAccounts({ ...query, role: "student" }),
                  listAccounts({ ...query, role: "organizer" }),
                ])
              )
                .flat()
                .sort(sortByName)
            : await listAccounts({ ...query, role });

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
      // Invalidate this request if the effect reruns or the component unmounts.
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

export default useAccounts;
