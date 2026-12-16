import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

import "./admin-modal.css";

interface ModalProps {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: "md" | "lg";
  tone?: "default" | "danger";
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

/** Open dialogs in mount order. Only the topmost one handles Escape and Tab,
 * so a confirmation dialog stacked over a details dialog behaves correctly. */
const openModals: symbol[] = [];
let bodyOverflowBeforeModals: string | null = null;

function Modal({
  title,
  description,
  onClose,
  children,
  footer,
  size = "md",
  tone = "default",
}: ModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    const modalId = Symbol("admin-modal");

    if (openModals.length === 0) {
      bodyOverflowBeforeModals = document.body.style.overflow;
    }
    openModals.push(modalId);
    document.body.style.overflow = "hidden";

    const firstFocusable =
      dialog?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
    (firstFocusable ?? dialog)?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      // A stacked dialog is on top and owns keyboard interactions.
      if (openModals[openModals.length - 1] !== modalId) return;

      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab" || !dialog) return;

      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      );

      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (
        event.shiftKey &&
        (document.activeElement === first ||
          document.activeElement === dialog)
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);

      const index = openModals.indexOf(modalId);
      if (index !== -1) openModals.splice(index, 1);

      if (openModals.length === 0) {
        document.body.style.overflow = bodyOverflowBeforeModals ?? "";
        bodyOverflowBeforeModals = null;
      }

      previouslyFocused?.focus();
    };
  }, []);

  return createPortal(
    <div
      className="admin-modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCloseRef.current();
      }}
    >
      <div
        ref={dialogRef}
        className={`admin-modal ${
          size === "lg" ? "admin-modal--lg" : ""
        } ${tone === "danger" ? "admin-modal--danger" : ""}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <header className="admin-modal__head">
          <div className="admin-modal__heading">
            <h2 id={titleId}>{title}</h2>
            {description && <p>{description}</p>}
          </div>

          <button
            type="button"
            className="admin-modal__close"
            onClick={() => onCloseRef.current()}
            aria-label="Close dialog"
          >
            ×
          </button>
        </header>

        <div className="admin-modal__body">{children}</div>

        {footer && <footer className="admin-modal__footer">{footer}</footer>}
      </div>
    </div>,
    document.body
  );
}

export default Modal;
