import { Sparkles } from "lucide-react";

import StudentSidebar from "../../student-home/components/StudentSidebar";
import OutingForm from "../components/OutingForm";
import "../styles/outing-form.css";
import PageThemeToggle from "../../../shared/theme/PageThemeToggle";

function CreateOutingPage() {
  return (
    <div className="student-home-layout outing-page-layout">
      <StudentSidebar />

      <main className="student-home-main outing-page-main">
        <PageThemeToggle />
        <div className="outing-journey-shell">
          <header className="outing-journey-hero">
            <div className="outing-journey-orb outing-journey-orb--one" aria-hidden="true" />
            <div className="outing-journey-orb outing-journey-orb--two" aria-hidden="true" />

            <div className="outing-journey-hero-copy">
              <span className="outing-journey-kicker">
                <Sparkles size={12} aria-hidden="true" />
                <span>THE LINE · 7 STATIONS TO YOUR NEXT MEMORY</span>
              </span>
              <h1>Host an outing</h1>
              <p>
                Move through the seven stations in any order — craft the vibe,
                pick a spot, and gather students around something you love.
              </p>
            </div>
          </header>

          <OutingForm />
        </div>
      </main>
    </div>
  );
}

export default CreateOutingPage;
