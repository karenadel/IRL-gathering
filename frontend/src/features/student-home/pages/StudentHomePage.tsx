
import StudentSidebar from "../components/StudentSidebar";
import "../styles/student-home.css";

function StudentHomePage() {
  return (
    <div className="student-home-layout">
      <StudentSidebar />

      <main className="student-home-main">
        <h1>Welcome to IRL.</h1>
        <p>Your student dashboard will be here.</p>
      </main>
    </div>
  );
}

export default StudentHomePage;
