
import { Routes, Route } from "react-router-dom";
import AuthPage from "./features/auth/pages/AuthPage";

import ProtectedRoute from "./features/auth/components/ProtectedRoute";
import RoleRoute from "./features/auth/components/RoleRoute";

import StudentHomePage from "./features/student-home/pages/StudentHomePage";
import CreateOutingPage from "./features/outings/pages/CreateOutingPage";

function HomePage() {
  return <h1>IRL Gathering</h1>;
}

function ProfilePage() {
  return <h1>My Profile</h1>;
}

function AdminPage() {
  return <h1>Admin Dashboard</h1>;
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />

      {/* TEMPORARY PREVIEW ROUTE */}
      <Route path="/student/home" element={<StudentHomePage />} />
      <Route path="/student/outings/create" element={<CreateOutingPage />} />
      
      <Route element={<AuthPage />}>
        <Route path="/login" />
        <Route path="/signup" />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/profile" element={<ProfilePage />} />

        <Route element={
          <RoleRoute allowedRoles={["administrator"]} />
        }>
          <Route path="/admin" element={<AdminPage />} />
        </Route>
      </Route>
    </Routes>
  );
}

export default App;
