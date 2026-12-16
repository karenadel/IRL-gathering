import type { ReactNode } from "react";

import StudentSidebar from "./StudentSidebar";
import "../styles/student-home.css";
import "../styles/student-pages.css";

interface StudentPageShellProps {
  children: ReactNode;
  className?: string;
}

/**
 * Shared student workspace frame. Keeps the resizable student sidebar in one
 * place so every student page lines up the same way as the home dashboard.
 */
function StudentPageShell({ children, className = "" }: StudentPageShellProps) {
  return (
    <div className="student-home-layout student-shell-layout">
      <StudentSidebar />
      <main className="student-home-main student-shell-main">
        <div
          className={["student-shell-page", className]
            .filter(Boolean)
            .join(" ")}
        >
          {children}
        </div>
      </main>
    </div>
  );
}

export default StudentPageShell;
