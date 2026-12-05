import { useCallback, useEffect, useRef, useState } from "react";
import { listAdministrators } from "../api/admin.api";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { useDebouncedValue } from "../../../shared/hooks/useDebouncedValue";
import type { AdministratorEntry } from "../types/admin.types";

export default function useAdministrators(search: string, enabled: boolean) {
  const query = useDebouncedValue(search, 300);
  const [administrators, setAdministrators] = useState<AdministratorEntry[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const requestRef = useRef(0);

  useEffect(() => {
    const request = requestRef;
    const requestId = ++request.current;
    if (enabled) {
      queueMicrotask(() => {
        if (request.current !== requestId) return;
        setLoading(true);
        setError(null);
        void listAdministrators(query).then(
          (result) => {
            if (request.current !== requestId) return;
            setAdministrators(result.administrators);
            setHasMore(result.hasMore);
            setPage(1);
          },
          (failure: unknown) => {
            if (request.current === requestId) setError(getApiError(failure).message);
          }
        ).finally(() => {
          if (request.current === requestId) setLoading(false);
        });
      });
    }
    return () => { if (request.current === requestId) request.current++; };
  }, [enabled, query, refreshKey]);

  const loadMore = useCallback(async () => {
    if (!enabled || loading || !hasMore) return;
    const requestId = requestRef.current;
    setLoading(true);
    try {
      const result = await listAdministrators(query, page + 1);
      if (requestRef.current !== requestId) return;
      setAdministrators((current) => [...current, ...result.administrators]);
      setPage(page + 1);
      setHasMore(result.hasMore);
    } catch (failure) {
      if (requestRef.current === requestId) setError(getApiError(failure).message);
    } finally {
      if (requestRef.current === requestId) setLoading(false);
    }
  }, [enabled, hasMore, loading, page, query]);

  return {
    administrators, hasMore, loading, error, loadMore,
    refetch: () => setRefreshKey((current) => current + 1),
  };
}
