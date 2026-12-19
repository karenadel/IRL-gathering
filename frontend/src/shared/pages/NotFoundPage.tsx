import { Link } from "react-router-dom";
import Logo from "../components/Logo";
import "./NotFoundPage.css";

export default function NotFoundPage() {
  return (
    <main className="not-found" aria-labelledby="not-found-title">
      <section className="not-found__card">
        <Logo className="not-found__logo" />
        <p className="not-found__code">404</p>
        <h1 id="not-found-title">Lost, grandpa?</h1>
        <p className="not-found__message">
          This page doesn&apos;t exist. Let&apos;s get you back home.
        </p>
        {/* The root route already resolves role homes and required auth steps. */}
        <Link className="not-found__home" to="/" replace>
          Take me home <span aria-hidden="true">→</span>
        </Link>
      </section>
    </main>
  );
}
