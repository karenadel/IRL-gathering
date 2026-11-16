import { Link, Route, Routes } from "react-router";

function Home() {
  return <h1>IRL Gathering</h1>;
}

function Login() {
  return <h1>Log in</h1>;
}

function Outings() {
  return <h1>Browse outings</h1>;
}

function NotFound() {
  return <h1>Page not found</h1>;
}

export default function App() {
  return (
    <>
      <nav>
        <Link to="/">Home</Link>{" | "}
        <Link to="/login">Log in</Link>{" | "}
        <Link to="/outings">Outings</Link>
      </nav>

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/outings" element={<Outings />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}