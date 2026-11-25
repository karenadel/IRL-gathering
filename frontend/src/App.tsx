
import { Routes, Route } from "react-router-dom";

import ProtectedRoute from "./features/auth/components/ProtectedRoute";
import RoleRoute from "./features/auth/components/RoleRoute";

function HomePage() {
  return <h1>IRL Gathering</h1>;
}

function LoginPlaceholder() {
  return <h1>Login page coming soon</h1>;
}

function SignupPlaceholder() {
  return <h1>Signup page coming soon</h1>;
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

      <Route path="/login" element={<LoginPlaceholder />} />
      <Route path="/signup" element={<SignupPlaceholder />} />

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
