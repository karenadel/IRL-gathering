import type { ReactNode } from "react";

import "./PageState.css";

interface BaseStateProps {
  /** Centers the state in the full viewport — use for route guards. */
  fullPage?: boolean;
  className?: string;
}

interface LoadingStateProps extends BaseStateProps {
  message?: string;
}

/** Shared centered loading state: spinner + message. */
export function LoadingState({
  message = "Loading…",
  fullPage = false,
  className,
}: LoadingStateProps) {
  return (
    <div
      className={stateClass(fullPage, className)}
      role="status"
      aria-live="polite"
    >
      <div className="page-state__spinner" aria-hidden="true" />
      <p>{message}</p>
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
