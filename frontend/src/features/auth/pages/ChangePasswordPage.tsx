import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { changePassword } from "../api/auth.api";
import { useAuth } from "../hooks/useAuth";
import { validatePassword } from "../utils/passwordPolicy";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import PasswordInput from "../components/PasswordInput";
import { AuthScene } from "../../../components/auth/AuthLayout";

function ChangePasswordPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;

    const form = new FormData(e.currentTarget);
    const currentPassword = String(form.get("currentPassword") ?? "");
    const newPassword = String(form.get("newPassword") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");

    setErrors({});
    setMessage(null);

    const problems: Record<string, string> = {};

    if (!currentPassword) {
      problems.currentPassword = "Enter your current password.";
    }

    const passwordProblem = validatePassword(newPassword);
    if (passwordProblem) {
      problems.newPassword = passwordProblem;
    } else if (newPassword === currentPassword) {
      problems.newPassword = "Choose a password different from your current one.";
    }

    if (!confirmPassword) {
      problems.confirmPassword = "Confirm your new password.";
    } else if (newPassword !== confirmPassword) {
      problems.confirmPassword = "Passwords don’t match.";
    }

    if (Object.keys(problems).length > 0) {
      setErrors(problems);
      return;
    }

    setBusy(true);
    try {
      await changePassword({ currentPassword, newPassword });

      // The backend revokes every session and clears the cookie after a
      // password change, so clear the local session and ask for a fresh login.
      await logout();
      navigate("/login", { replace: true, state: { passwordReset: true } });
    } catch (err) {
      const apiError = getApiError(err);

      // An expired session is handled centrally by the API client.
      if (apiError.code === "UNAUTHENTICATED") return;

      if (apiError.code === "INVALID_PASSWORD") {
        setErrors({ currentPassword: "Your current password is incorrect." });
      } else if (apiError.code === "VALIDATION_ERROR") {
        setErrors({ newPassword: apiError.message });
      } else {
        setMessage(apiError.message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AuthScene
        mode="login"
        promo={{
          title: "Fresh start.",
          body: "Choose a new password you’ll remember.",
          cta: { label: "Back to profile", to: "/profile" },
        }}
      />
      <h1 className="auth-title">Change your password.</h1>
      <p className="auth-lead">
        You’ll be logged out everywhere and asked to sign in with the new password.
      </p>
      <form onSubmit={handleSubmit} noValidate>
        <div className="auth-field">
          <label className="auth-label" htmlFor="current-password">Current password</label>
          <PasswordInput
            id="current-password"
            name="currentPassword"
            autoComplete="current-password"
            aria-invalid={Boolean(errors.currentPassword) || undefined}
            required
          />
          {errors.currentPassword && (
            <p className="auth-error" role="alert">{errors.currentPassword}</p>
          )}
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="new-password">New password</label>
          <PasswordInput
            id="new-password"
            name="newPassword"
            minLength={12}
            autoComplete="new-password"
            aria-invalid={Boolean(errors.newPassword) || undefined}
            required
          />
          {errors.newPassword ? (
            <p className="auth-error" role="alert">{errors.newPassword}</p>
          ) : (
            <p className="auth-hint">Use at least 12 characters.</p>
          )}
        </div>

        <div className="auth-field">
          <label className="auth-label" htmlFor="confirm-new-password">Confirm new password</label>
          <PasswordInput
            id="confirm-new-password"
            name="confirmPassword"
            minLength={12}
            autoComplete="new-password"
            aria-invalid={Boolean(errors.confirmPassword) || undefined}
            required
          />
          {errors.confirmPassword && (
            <p className="auth-error" role="alert">{errors.confirmPassword}</p>
          )}
        </div>

        <button className="auth-btn" type="submit" disabled={busy}>
          {busy ? "Saving…" : "Change password"}
        </button>

        {message && (
          <p className="auth-alert" role="alert">
            {message}
          </p>
        )}
      </form>

      <p className="auth-foot">
        <Link to="/profile" className="auth-link">
          Back to profile
        </Link>
      </p>
    </>
  );
}

export default ChangePasswordPage;
