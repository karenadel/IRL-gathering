import { useEffect, useRef } from "react";

import "./Toast.css";

interface ToastProps {
  message: string;
  onDismiss: () => void;
  /** Milliseconds before the toast dismisses itself. */
  duration?: number;
  /** Short status label shown above the message. */
  label?: string;
}

/** Fixed bottom-right success card that dismisses itself after `duration`. */
function Toast({
  message,
  onDismiss,
  duration = 4000,
  label = "Success",
}: ToastProps) {
  // Keep the latest callback in a ref so a parent re-render does not restart
  // the countdown before it fires.
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      onDismissRef.current();
    }, duration);

    return () => window.clearTimeout(timer);
  }, [message, duration]);

  return (
    <div className="toast" role="status" aria-live="polite">
      <span className="toast__icon" aria-hidden="true">
        ✓
      </span>

      <div className="toast__body">
        <span className="toast__label">{label}</span>
        <p className="toast__message">{message}</p>
      </div>

      <button
        type="button"
        className="toast__close"
        onClick={onDismiss}
        aria-label="Dismiss notification"
      >
        ×
      </button>
    </div>
  );
}

export default Toast;
