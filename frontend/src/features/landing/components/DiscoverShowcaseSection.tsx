
import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

import type { CurrentUser } from "../../auth/types/auth.types";
import OutingCard, {
  type OutingCardItem,
} from "../../outings/components/OutingCard";
import {
  discoverOutings,
  getPublicOutings,
} from "../../outings/services/outingService";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { OutingCardSkeleton } from "../../../shared/components/Skeleton";

interface DiscoverShowcaseSectionProps {
  user: CurrentUser | null;
}

export default function DiscoverShowcaseSection({
  user,
}: DiscoverShowcaseSectionProps) {
  const isVerifiedStudent = Boolean(
    user && user.role === "student" && user.emailVerified,
  );

  const [retryCount, setRetryCount] = useState(0);
  const fetchKey = `${isVerifiedStudent ? user?.id ?? "student" : "public"
    }|${retryCount}`;

  const [state, setState] = useState<{
    key: string;
    outings: OutingCardItem[];
    error: string | null;
  }>({
    key: "",
    outings: [],
    error: null,
  });

  useEffect(() => {
    let cancelled = false;

    const loader = isVerifiedStudent
      ? discoverOutings({ sort: "soonest", page: 1 }).then((res) =>
        res.outings.slice(0, 6),
      )
      : getPublicOutings().then((res) => res.outings.slice(0, 6));

    loader
      .then((outings) => {
        if (cancelled) return;

        setState({
          key: fetchKey,
          outings,
          error: null,
        });
      })
      .catch((error) => {
        if (cancelled) return;

        setState({
          key: fetchKey,
          outings: [],
          error: getApiError(error).message,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [isVerifiedStudent, fetchKey]);

  const isLoading = state.key !== fetchKey;

  return (
    <section
      className="landing-discover-section"
      id="discover"
      aria-labelledby="landing-discover-heading"
    >
      <div className="landing-discover-head">
        <h2 id="landing-discover-heading">DISCOVER OUTINGS</h2>
      </div>

      {isLoading ? (
        <div
          className="landing-discover-skeletons"
          role="status"
          aria-label="Loading outings"
        >
          {[0, 1, 2].map((index) => (
            <OutingCardSkeleton key={index} />
          ))}
        </div>
      ) : state.error ? (
        <div
          className="landing-discover-state landing-discover-state--error"
          role="alert"
        >
          <p>{state.error}</p>
          <button
            type="button"
            className="landing-btn-outline"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            <RefreshCw size={15} aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : state.outings.length === 0 ? (
        <div className="landing-discover-state">
          <p>No upcoming outings available right now.</p>
        </div>
      ) : (
        <div className="discover-grid">
          {state.outings.map((outing, index) => (
            <OutingCard
              key={
                outing.id ??
                `${outing.title}-${outing.startAt}-${index}`
              }
              outing={outing}
              detailTo={
                isVerifiedStudent
                  ? `/student/outings/${outing.id}`
                  : "/login"
              }
              linkState={undefined}
            />
          ))}
        </div>
      )}
    </section>
  );
}
