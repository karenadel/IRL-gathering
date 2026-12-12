
import StudentSidebar from "../../student-home/components/StudentSidebar";

import OutingForm from "../components/OutingForm";

import "../styles/outing-form.css";

function CreateOutingPage() {
  return (
    <div className="student-home-layout outing-page-layout">
      <StudentSidebar />

      <main className="student-home-main outing-page-main">
        <header className="outing-page-header">
          <span className="outing-page-label">
            YOUR CAMPUS, YOUR PLANS
          </span>

          <h1>Host an outing</h1>

          <p>
            Bring people together around something you love.
          </p>
        </header>

        <OutingForm />
      </main>
    </div>
  );
}

export default CreateOutingPage;
