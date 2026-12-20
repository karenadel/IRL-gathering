import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { NavLink } from "react-router-dom";
import ConfirmDialog from "../ConfirmDialog/ConfirmDialog";
import Logo from "../Logo";
import SidebarIcon from "./SidebarIcon";
import SidebarWorldScene from "./SidebarWorldScene";
import type { SidebarProps } from "./sidebar.types";
import "./sidebar.css";
import "./sidebar-worlds.css";

const MIN_EXPANDED_WIDTH = 220;
const MAX_WIDTH = 320;
const COLLAPSED_WIDTH = 76;
const DEFAULT_WIDTH = 250;
const AUTO_COLLAPSE_THRESHOLD = 200;
const EXPAND_THRESHOLD = MIN_EXPANDED_WIDTH;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function GenericSidebar({
  navItems,
  workspaceLabel,
  onSignOut,
  resizable = false,
  tone = "full",
}: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isSignOutConfirmOpen, setIsSignOutConfirmOpen] = useState(false);

  const sidebarRef = useRef<HTMLElement>(null);
  const isResizingRef = useRef(false);
  const sidebarId = useId();

  const closeMobileMenu = () => setIsMobileOpen(false);

  const toggleMobileMenu = () => {
    if (!isMobileOpen) {
      // Make sure the drawer always opens expanded with labels visible.
      setIsCollapsed(false);
    }
    setIsMobileOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!isMobileOpen) return;

    const previousOverflow = document.body.style.overflow;
    const mediaQuery = window.matchMedia("(max-width: 900px)");

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileOpen(false);
      }
    };

    const handleBreakpointChange = (event: MediaQueryListEvent) => {
      if (!event.matches) {
        setIsMobileOpen(false);
      }
    };

    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    mediaQuery.addEventListener("change", handleBreakpointChange);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      mediaQuery.removeEventListener("change", handleBreakpointChange);
    };
  }, [isMobileOpen]);

  const effectiveWidth = isCollapsed ? COLLAPSED_WIDTH : sidebarWidth;

  const handleResizeStart = (
    event: React.PointerEvent<HTMLDivElement>
  ) => {
    if (!resizable) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    isResizingRef.current = true;
    setIsResizing(true);
  };

  const handleResize = (
    event: React.PointerEvent<HTMLDivElement>
  ) => {
    if (!isResizingRef.current || !sidebarRef.current) return;

    const sidebarLeft =
      sidebarRef.current.getBoundingClientRect().left;
    const rawWidth = event.clientX - sidebarLeft;

    if (isCollapsed) {
      if (rawWidth < EXPAND_THRESHOLD) return;

      setIsCollapsed(false);
      setIsResizing(true);
      setSidebarWidth(
        clamp(rawWidth, MIN_EXPANDED_WIDTH, MAX_WIDTH)
      );
      return;
    }

    if (rawWidth < AUTO_COLLAPSE_THRESHOLD) {
      // Re-enable the width transition so the collapse animates.
      setIsCollapsed(true);
      setIsResizing(false);
      return;
    }

    setSidebarWidth(
      clamp(rawWidth, MIN_EXPANDED_WIDTH, MAX_WIDTH)
    );
  };

  const handleResizeEnd = (
    event: React.PointerEvent<HTMLDivElement>
  ) => {
    isResizingRef.current = false;
    setIsResizing(false);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleResizeKeyDown = (
    event: React.KeyboardEvent<HTMLDivElement>
  ) => {
    if (!resizable) return;

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setIsCollapsed((prev) => !prev);
      return;
    }

    const step = event.shiftKey ? 24 : 8;
    let nextWidth: number;

    switch (event.key) {
      case "ArrowLeft":
        nextWidth = effectiveWidth - step;
        break;
      case "ArrowRight":
        nextWidth = effectiveWidth + step;
        break;
      case "Home":
        setIsCollapsed(true);
        return;
      case "End":
        setIsCollapsed(false);
        setSidebarWidth(MAX_WIDTH);
        return;
      default:
        return;
    }

    event.preventDefault();

    if (isCollapsed) {
      if (event.key === "ArrowRight") {
        setIsCollapsed(false);
        setSidebarWidth(MIN_EXPANDED_WIDTH);
      }
      return;
    }

    if (nextWidth < MIN_EXPANDED_WIDTH) {
      setIsCollapsed(true);
      return;
    }

    setSidebarWidth(
      clamp(nextWidth, MIN_EXPANDED_WIDTH, MAX_WIDTH)
    );
  };

  const sidebarStyle = resizable
    ? ({
        "--sidebar-width": `${effectiveWidth}px`,
      } as React.CSSProperties)
    : undefined;

  return (
    <>
      {createPortal(
        <>
          <button
            type="button"
            className={`sidebar-mobile-toggle ${isMobileOpen ? "is-open" : ""}`}
            onClick={toggleMobileMenu}
            aria-label={isMobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={isMobileOpen}
            aria-controls={sidebarId}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {isMobileOpen ? (
                <>
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </>
              ) : (
                <>
                  <path d="M4 7h16" />
                  <path d="M4 12h16" />
                  <path d="M4 17h16" />
                </>
              )}
            </svg>
          </button>

          {isMobileOpen && (
            <div
              className="sidebar-mobile-backdrop"
              onClick={closeMobileMenu}
              aria-hidden="true"
            />
          )}
        </>,
        document.body
      )}

    <aside
      ref={sidebarRef}
      id={sidebarId}
      aria-label="Workspace navigation"
      data-role-tone={tone}
      className={`student-sidebar
        ${resizable ? "student-sidebar--resizable" : ""}
        ${isCollapsed ? "student-sidebar--collapsed" : ""}
        ${isResizing ? "student-sidebar--resizing" : ""}
        ${isMobileOpen ? "student-sidebar--mobile-open" : ""}
      `}
      style={sidebarStyle}
    >
      <div className="sidebar-inner">
        {/* HEADER */}
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <Logo className="sidebar-logo" />

            <span className="sidebar-brand-tagline">
              IN REAL LIFE
            </span>
          </div>
        </div>

        {/* WORKSPACE LABEL */}
        <div className="sidebar-workspace-label">
          <span className="workspace-icon">✿</span>
          <span className="sidebar-workspace-text">
            {workspaceLabel}
          </span>
        </div>

        {/* NAVIGATION */}
        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const world = item.world ?? item.icon;
            const worldVariant = item.worldVariant ?? "default";
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.end ?? false}
                data-world={world}
                data-world-variant={worldVariant}
                className={({ isActive }) =>
                  `sidebar-nav-link ${isActive ? "active" : ""}`
                }
                title={isCollapsed ? item.label : undefined}
                aria-label={item.label}
                onClick={closeMobileMenu}
              >
                <SidebarWorldScene world={world} variant={worldVariant} />

                <span className="sidebar-nav-icon">
                  <SidebarIcon name={item.icon} />
                </span>

                <span className="sidebar-nav-label">
                  {item.label}
                </span>
              </NavLink>
            );
          })}
        </nav>

        {/* FOOTER */}
        <div className="sidebar-footer">
          <div className="sidebar-footer-divider" />

          <button
            className="sidebar-bottom-button sidebar-collapse-button"
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            title={
              isCollapsed ? "Expand sidebar" : "Collapse sidebar"
            }
            aria-label={
              isCollapsed ? "Expand sidebar" : "Collapse sidebar"
            }
            aria-expanded={!isCollapsed}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.7}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {isCollapsed ? (
                <>
                  <path d="m9 18 6-6-6-6" />
                  <path d="M4 4v16" />
                </>
              ) : (
                <>
                  <path d="m15 18-6-6 6-6" />
                  <path d="M4 4v16" />
                </>
              )}
            </svg>

            <span className="sidebar-button-label">
              {isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            </span>
          </button>

          <button
            className="sidebar-bottom-button sidebar-signout"
            type="button"
            title="Sign out"
            aria-label="Sign out"
            onClick={() => {
              closeMobileMenu();
              setIsSignOutConfirmOpen(true);
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.7}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M10 17l5-5-5-5" />
              <path d="M15 12H3" />
              <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
            </svg>

            <span className="sidebar-button-label">Sign out</span>
          </button>
        </div>
      </div>

      {/* RESIZE HANDLE */}
      {resizable && (
        <div
          className="sidebar-resize-handle"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize sidebar"
          aria-valuemin={COLLAPSED_WIDTH}
          aria-valuemax={MAX_WIDTH}
          aria-valuenow={effectiveWidth}
          tabIndex={0}
          onPointerDown={handleResizeStart}
          onPointerMove={handleResize}
          onPointerUp={handleResizeEnd}
          onPointerCancel={handleResizeEnd}
          onLostPointerCapture={() => {
            isResizingRef.current = false;
            setIsResizing(false);
          }}
          onKeyDown={handleResizeKeyDown}
        />
      )}
    </aside>

    {isSignOutConfirmOpen && (
      <ConfirmDialog
        title="Are you sure you want to sign out?"
        description="You'll need to sign back in to access your workspace. Any unsaved changes will be lost."
        confirmLabel="Sign out"
        cancelLabel="Stay signed in"
        tone="danger"
        onConfirm={() => {
          setIsSignOutConfirmOpen(false);
          onSignOut();
        }}
        onClose={() => setIsSignOutConfirmOpen(false)}
      />
    )}
    </>
  );
}

export default GenericSidebar;
