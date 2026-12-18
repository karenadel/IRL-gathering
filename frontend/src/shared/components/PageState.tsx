import type { ReactNode } from "react";

import { Skeleton, SkeletonText } from "./Skeleton";
import "./PageState.css";

interface BaseStateProps {
  /** Centers the state in the full viewport — use for route guards. */
  fullPage?: boolean;
  className?: string;
}

interface LoadingStateProps extends BaseStateProps {
  message?: string;
}

/** Shared loading state: page skeleton layout with a visually hidden status label. */
export function LoadingState({
  message = "Loading…",
  fullPage = false,
  className,
}: LoadingStateProps) {
  return (
    <div
      className={`${stateClass(fullPage, className)} page-state--loading`}
      role="status"
      aria-live="polite"
      aria-label={message}
    >
      <div className="page-state__skeleton" aria-hidden="true">
        <Skeleton width={140} height={13} radius={999} />
        <Skeleton width="min(380px, 72vw)" height={38} radius={12} />
        <SkeletonText lines={2} className="page-state__skeleton-copy" />
        <div className="page-state__skeleton-grid">
          <Skeleton height={156} radius={20} />
          <Skeleton height={156} radius={20} />
          <Skeleton height={156} radius={20} />
        </div>
      </div>
      <span className="page-state__sr-only">{message}</span>
    </div>
  );
}

interface ErrorStateProps extends BaseStateProps {
  title?: string;
  message: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  children?: ReactNode;
}

/** Shared centered error state: optional title, message, retry and extra actions. */
export function ErrorState({
  title,
  message,
  onRetry,
  retryLabel = "Try again",
  children,
  fullPage = false,
  className,
}: ErrorStateProps) {
  const hasActions = onRetry !== undefined || children !== undefined;

  return (
    <div
      className={stateClass(fullPage, className)}
      role="alert"
    >
      {title && <h3>{title}</h3>}
      <p>{message}</p>
      {hasActions && (
        <div className="page-state__actions">
          {onRetry && (
            <button type="button" onClick={onRetry}>
              {retryLabel}
            </button>
          )}
          {children}
        </div>
      )}
    </div>
  );
}

function stateClass(fullPage: boolean, className?: string): string {
  return ["page-state", fullPage ? "page-state--full" : "", className]
    .filter(Boolean)
    .join(" ");
}
