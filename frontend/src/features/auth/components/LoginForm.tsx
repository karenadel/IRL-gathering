import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import {
  isValidEmail,
  normalizeEmail,
} from "../../../shared/utils/validateUniversityEmail";
import { useCooldown } from "../hooks/useCooldown";
import {
  formatCooldown,
  LOGIN_COOLDOWN_KEY,
} from "../utils/cooldownStore";
import PasswordInput from "./PasswordInput";
import "./AuthForm.css";

interface Props {
  onLogin: (email: string, password: string) => Promise<void>;
}

interface LoginRouterState {
  passwordReset?: boolean;
  sessionExpired?: boolean;
  from?: { pathname?: string; search?: string; hash?: string };
}

function LoginForm({ onLogin }: Props) {
  const location = useLocation();
  const navigate = useNavigate();
  const routerState = location.state as LoginRouterState | null;
  const resetSuccess = Boolean(routerState?.passwordReset);
  const sessionExpired = Boolean(routerState?.sessionExpired);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(
    resetSuccess
      ? {
          kind: "ok",
          text: "Your password has been reset. Log in with your new password.",
        }
      : sessionExpired
        ? {
            kind: "err",
            text: "Your session has ended. Please sign in again.",
          }
        : null
  );
  const [busy, setBusy] = useState(false);
  const cooldown = useCooldown(LOGIN_COOLDOWN_KEY);

  // The notice is tied to router state. Clear only the notice flags after they
  // have been read so refreshes and later visits do not repeat them, while
  // keeping `from` so a successful login can still return to the intended page.
  useEffect(() => {
    if (!resetSuccess && !sessionExpired) return;

    const rest: Record<string, unknown> = { ...(routerState ?? {}) };
    delete rest.passwordReset;
    delete rest.sessionExpired;

    navigate(location.pathname, {
      replace: true,
      state: Object.keys(rest).length > 0 ? rest : null,
    });
  }, [resetSuccess, sessionExpired, routerState, navigate, location.pathname]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || cooldown.isCoolingDown) return;

    const form = new FormData(e.currentTarget);
    const email = normalizeEmail(String(form.get("email") ?? ""));
    const password = String(form.get("password") ?? "");

    setErrors({});
    setMessage(null);

    const problems: Record<string, string> = {};
    if (!isValidEmail(email)) {
      problems.email = "Enter a valid email address.";
    }
    if (!password) {
      problems.password = "Enter your password.";
    }

    if (Object.keys(problems).length > 0) {
      setErrors(problems);
      return;
    }

    setBusy(true);
    try {
      await onLogin(email, password);
    } catch (err) {
      const apiError = getApiError(err);
      const fieldErrors = apiError.fieldErrors ?? {};

      if (apiError.status === 429) {
        cooldown.start(apiError.retryAfterSeconds ?? 60);
      }

      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0) {
        setMessage({ kind: "err", text: apiError.message });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="form-field">
        <label htmlFor="login-email">Email</label>
        <input
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          aria-invalid={Boolean(errors.email) || undefined}
          required
        />
        {errors.email && <p className="form-field__error">{errors.email}</p>}
      </div>

      <div className="form-field">
        <label htmlFor="login-password">Password</label>
        <PasswordInput
          id="login-password"
          name="password"
          autoComplete="current-password"
          aria-invalid={Boolean(errors.password) || undefined}
          required
        />
        {errors.password && <p className="form-field__error">{errors.password}</p>}
      </div>

      <Link to="/forgot-password" className="link form-forgot">
        Forgot password?
      </Link>

      <button
        className="form-submit"
        type="submit"
        disabled={busy || cooldown.isCoolingDown}
      >
        {busy
          ? "Please wait…"
          : cooldown.isCoolingDown
            ? `Try again in ${formatCooldown(cooldown.secondsLeft)}`
            : "Log in"}
      </button>

      {message && (
        <p
          className={`form-message form-message--${message.kind}`}
          role={message.kind === "err" ? "alert" : "status"}
        >
          {message.text}
        </p>
      )}
    </form>
  );
}

export default LoginForm;
