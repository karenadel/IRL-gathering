import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ShieldAlert, Sparkles } from "lucide-react";

import StudentSidebar from "../../student-home/components/StudentSidebar";
import "../../student-home/styles/student-home.css";
import { useAuth } from "../../auth/hooks/useAuth";
import { Skeleton, SkeletonText } from "../../../shared/components/Skeleton";
import { getApiError, type ApiError } from "../../../shared/utils/getErrorMessage";
import OutingForm from "../components/OutingForm";
import { getOutingDetails } from "../services/outingService";
import type { OutingDetailResponse } from "../types/outing.types";

import "../styles/outing-details.css";
import "../styles/outing-form.css";
import PageThemeToggle from "../../../shared/theme/PageThemeToggle";

function EditOutingPage() {
  const { outingId } = useParams<{ outingId: string }>();
  const { user, isLoading: authLoading } = useAuth();

  const canLoad =
    !authLoading && Boolean(user && user.role === "student" && user.emailVerified);

  const [retryCount, setRetryCount] = useState(0);
  const fetchKey = `${outingId ?? ""}|retry=${retryCount}`;

  const [editState, setEditState] = useState<{
    key: string;
    outing: OutingDetailResponse | null;
    hasStarted: boolean;
    error: ApiError | null;
  }>({
    key: "",
    outing: null,
    hasStarted: false,
    error: null,
  });

  useEffect(() => {
    if (!canLoad || !outingId) return;
    let cancelled = false;

    getOutingDetails(outingId)
      .then((outing) => {
        if (cancelled) return;
        setEditState({
          key: fetchKey,
          outing,
          hasStarted: new Date(outing.startAt).getTime() <= Date.now(),
          error: null,
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setEditState({
          key: fetchKey,
          outing: null,
          hasStarted: false,
          error: getApiError(error),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [canLoad, outingId, fetchKey]);

  const isLoading =
    authLoading || (canLoad && Boolean(outingId) && editState.key !== fetchKey);

  const outing = editState.outing;
  const isHost = Boolean(
    outing && (outing.isHost ?? outing.host.id === user?.id),
  );
  const isEditable = Boolean(
    outing && isHost && outing.status === "open" && !editState.hasStarted,
  );

  return (
    <div className="student-home-layout outing-page-layout">
      <StudentSidebar />

      <main className="student-home-main outing-page-main">
        <PageThemeToggle />
        <div className="outing-journey-shell">
          <div style={{ marginBottom: "14px" }}>
            <Link
              to={
                outingId
                  ? `/student/outings/${outingId}/manage`
                  : "/student/outings"
              }
              className="outing-details-back"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Back to Manage Outing</span>
            </Link>
          </div>

          <header className="outing-journey-hero outing-journey-hero--edit">
            <div className="outing-journey-orb outing-journey-orb--one" aria-hidden="true" />
            <div className="outing-journey-orb outing-journey-orb--two" aria-hidden="true" />

            <div className="outing-journey-hero-copy">
              <span className="outing-journey-kicker">
                <Sparkles size={12} aria-hidden="true" />
                <span>THE LINE · UPDATE YOUR GATHERING</span>
              </span>
              <h1>Edit outing</h1>
              <p>
                Jump directly to any station to refine details before your
                gathering begins.
              </p>
            </div>
          </header>

          {isLoading ? (
          <div className="outing-form-skeleton" role="status" aria-label="Loading outing details">
            <div className="outing-form-skeleton__card" aria-hidden="true">
              <Skeleton width={140} height={12} radius={999} />
              <Skeleton width="46%" height={30} radius={10} />
              <SkeletonText lines={2} />
              <div className="outing-form-skeleton__grid">
                <Skeleton height={64} radius={14} />
                <Skeleton height={64} radius={14} />
                <Skeleton height={64} radius={14} />
                <Skeleton height={64} radius={14} />
              </div>
              <Skeleton height={120} radius={16} />
            </div>
          </div>
        ) : editState.error ? (
          <div
            className="dashboard-state-box dashboard-state-box--error"
            role="alert"
          >
            <span>{editState.error.message}</span>
            {editState.error.status !== 404 && (
              <button
                type="button"
                className="dashboard-retry-button"
                onClick={() => setRetryCount((count) => count + 1)}
              >
                Retry
              </button>
            )}
          </div>
        ) : outing && !isHost ? (
          <div
            className="dashboard-state-box dashboard-state-box--error"
            role="alert"
          >
            <span>
              <ShieldAlert size={16} aria-hidden="true" /> Only the host of this
              outing can edit its details.
            </span>
          </div>
        ) : outing && !isEditable ? (
          <div
            className="dashboard-state-box dashboard-state-box--error"
            role="alert"
          >
            <span>
              This outing can no longer be edited because it is {outing.status} or
              has already started.
            </span>
          </div>
          ) : outing && outingId ? (
            <OutingForm
              key={outing.id}
              mode="edit"
              outingId={outingId}
              initialOuting={outing}
            />
          ) : null}
        </div>
      </main>
    </div>
  );
}

export default EditOutingPage;
