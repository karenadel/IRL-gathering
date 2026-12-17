import { useEffect, useRef } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    cancelRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onCancel();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="org-dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <div
        className="org-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="org-confirm-title"
        aria-describedby="org-confirm-description"
      >
        <span
          className={`org-dialog__icon ${destructive ? "is-danger" : ""}`}
          aria-hidden="true"
        >
          <AlertTriangle size={22} strokeWidth={2} />
        </span>
        <h2 id="org-confirm-title">{title}</h2>
        <p id="org-confirm-description">{description}</p>
        <div className="org-dialog__actions">
          <button
            ref={cancelRef}
            type="button"
            className="org-btn org-btn--ghost"
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`org-btn ${destructive ? "org-btn--danger" : "org-btn--primary"}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy && <Loader2 size={15} className="org-spin" aria-hidden="true" />}
            {busy ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmDialog;
