import { useCallback, useEffect, useRef, useState } from "react";

import { listAccountsPage } from "../../admin/api/admin.api";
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
 * Paginated account search for the moderator sanctions workspace.
 * `GET /api/moderation/users` returns at most 50 accounts per page and excludes
 * administrators.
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
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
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
    isLoadingMore,
    hasMore,
    loadMore,
    error,
    refetch,
    appliedSearch: debouncedSearch.trim(),
  };
}

export default useModeratorAccounts;
