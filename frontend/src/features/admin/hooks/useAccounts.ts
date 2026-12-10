
import { useCallback, useEffect, useRef, useState } from "react";

import { listAccountsPage } from "../api/admin.api";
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

/**
 * Paginated administrator account directory.
 *
 * `role: "all"` is sent as a single request because the backend already
 * supports it; merging separate per-role page streams made the client-side
 * order drift between pages.
 */
function useAccounts({ search, role, state }: UseAccountsOptions) {
  const debouncedSearch = useDebouncedValue(search, 300);

  const [accounts, setAccounts] = useState<AccountDirectoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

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
      setIsLoadingMore(false);

      try {
        const result = await listAccountsPage({
          search: debouncedSearch,
          role,
          state,
        });

        if (requestIdRef.current !== requestId) return;

        setAccounts(result.users);
        setPage(1);
        setHasMore(result.hasMore);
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

  const loadMore = useCallback(async () => {
    if (!hasMore || isLoadingMore) return;

    const requestId = requestIdRef.current;
    const nextPage = page + 1;
    setIsLoadingMore(true);

    try {
      const result = await listAccountsPage({
        search: debouncedSearch,
        role,
        state,
        page: nextPage,
      });

      if (requestIdRef.current !== requestId) return;

      setAccounts((current) => [...current, ...result.users]);
      setPage(nextPage);
      setHasMore(result.hasMore);
    } catch (err) {
      if (requestIdRef.current === requestId) {
        setError(getApiError(err).message);
      }
    } finally {
      if (requestIdRef.current === requestId) setIsLoadingMore(false);
    }
  }, [debouncedSearch, hasMore, isLoadingMore, page, role, state]);

  return {
    accounts,
    isLoading,
    isRefreshing,
    error,
    refetch,
    loadMore,
    hasMore,
    isLoadingMore,
    appliedSearch: debouncedSearch.trim(),
  };
}

export default useAccounts;
