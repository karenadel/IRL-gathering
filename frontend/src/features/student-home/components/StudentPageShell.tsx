import type { ReactNode } from "react";

import StudentSidebar from "./StudentSidebar";
import WorkspaceFooter from "../../../shared/components/WorkspaceFooter";
import PageThemeToggle from "../../../shared/theme/PageThemeToggle";
import "../styles/student-home.css";
import "../styles/student-pages.css";

interface StudentPageShellProps {
  children: ReactNode;
  className?: string;
  hideFooter?: boolean;
}

/**
 * Shared student workspace frame. Keeps the resizable student sidebar in one
 * place so every student page lines up the same way as the home dashboard.
 */
function StudentPageShell({
  children,
  className = "",
  hideFooter = false,
}: StudentPageShellProps) {
  return (
    <div className="student-home-layout student-shell-layout">
      <StudentSidebar />
      <main className="student-home-main student-shell-main">
        <PageThemeToggle />
        <div
          className={["student-shell-page", className]
            .filter(Boolean)
            .join(" ")}
        >
          {children}
          {!hideFooter && (
            <WorkspaceFooter
              className="irl-workspace-footer--student"
              tagline="Your real life is waiting. Go make it happen."
            />
          )}
        </div>
      </main>
    </div>
  );
}

export default StudentPageShell;
