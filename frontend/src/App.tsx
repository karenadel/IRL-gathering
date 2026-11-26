
import { Routes, Route } from "react-router-dom";
import AuthPage from "./features/auth/pages/AuthPage";

import ProtectedRoute from "./features/auth/components/ProtectedRoute";
import RoleRoute from "./features/auth/components/RoleRoute";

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
