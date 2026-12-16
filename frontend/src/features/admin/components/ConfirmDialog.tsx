import type { ReactNode } from "react";

import Modal from "./Modal";
import Notice from "./Notice";

import "./admin-modal.css";

interface ConfirmDialogProps {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "primary" | "danger";
  isBusy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "primary",
  isBusy = false,
  error,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      tone={tone === "danger" ? "danger" : "default"}
      footer={
        <>
          <button
            type="button"
            className="admin-button"
            onClick={onClose}
            disabled={isBusy}
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            className={`admin-button ${
              tone === "danger"
                ? "admin-button--danger"
                : "admin-button--primary"
            }`}
            onClick={onConfirm}
            disabled={isBusy}
          >
            {isBusy ? "Working…" : confirmLabel}
          </button>
        </>
      }
    >
      <div className="admin-confirm__body">{children}</div>
      {error && <Notice tone="error">{error}</Notice>}
    </Modal>
  );
}

export default ConfirmDialog;
