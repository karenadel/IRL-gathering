import { useCallback, useEffect, useRef, useState } from "react";

import { getApiError } from "../../../shared/utils/getErrorMessage";
import {
  listAccountsPage,
  listAdministrators,
  listModeratorRequests,
  listPlatformSanctions,
} from "../api/admin.api";

export interface PlatformSnapshot {
  totalAccounts: number;
  students: number;
  organizers: number;
  moderators: number;
  administrators: number;
  restrictedAccounts: number;
  totalSanctions: number;
  activeSanctions: number;
  revokedSanctions: number;
  warnings: number;
  suspensions: number;
  bans: number;
  pendingApplications: number;
}

/**
 * Builds the live portion of the statistics page from endpoints that already
 * exist. Participation, attendance and outing activity still need dedicated
 * aggregation routes; this hook deliberately does not invent them.
 */
function usePlatformSnapshot() {
  const [snapshot, setSnapshot] = useState<PlatformSnapshot | null>(null);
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
        const [
          directory,
          students,
          organizers,
          moderators,
          suspended,
          banned,
          administrators,
          requests,
          sanctions,
        ] = await Promise.all([
          listAccountsPage({ role: "all", state: "all" }),
          listAccountsPage({ role: "student", state: "all" }),
          listAccountsPage({ role: "organizer", state: "all" }),
          listAccountsPage({ role: "moderator", state: "all" }),
          listAccountsPage({ role: "all", state: "suspended" }),
          listAccountsPage({ role: "all", state: "banned" }),
          listAdministrators("", 1),
          listModeratorRequests("all"),
          listPlatformSanctions("all"),
        ]);

        if (requestIdRef.current !== requestId) return;

        const now = Date.now();
        let activeSanctions = 0;
        let revokedSanctions = 0;
        let warnings = 0;
        let suspensions = 0;
        let bans = 0;

        for (const sanction of sanctions) {
          const expired =
            sanction.expiresAt !== null &&
            new Date(sanction.expiresAt).getTime() <= now;

          if (sanction.revokedAt !== null) {
            revokedSanctions += 1;
          } else if (!expired) {
            activeSanctions += 1;
          }

          if (sanction.type === "warning") warnings += 1;
          if (sanction.type === "suspension") suspensions += 1;
          if (sanction.type === "ban") bans += 1;
        }

        setSnapshot({
          totalAccounts: directory.total + administrators.total,
          students: students.total,
          organizers: organizers.total,
          moderators: moderators.total,
          administrators: administrators.total,
          restrictedAccounts: suspended.total + banned.total,
          totalSanctions: sanctions.length,
          activeSanctions,
          revokedSanctions,
          warnings,
          suspensions,
          bans,
          pendingApplications: requests.filter(
            (request) => request.status === "pending"
          ).length,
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

  return { snapshot, isLoading, error, refetch };
}

export default usePlatformSnapshot;
