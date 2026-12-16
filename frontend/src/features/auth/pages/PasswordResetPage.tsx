import { useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  confirmPasswordReset,
  requestPasswordReset,
  verifyPasswordReset,
} from "../api/auth.api";
import { useAuth } from "../hooks/useAuth";
import { useCooldown } from "../hooks/useCooldown";
import { authFieldErrors } from "../utils/authErrors";
import {
  formatCooldown,
  resetActionCooldownKey,
  resetRequestCooldownKey,
  startCooldown,
} from "../utils/cooldownStore";
import { validatePassword } from "../utils/passwordPolicy";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import {
  isValidEmail,
  normalizeEmail,
} from "../../../shared/utils/validateUniversityEmail";
import OtpInput from "../components/OtpInput";
import PasswordInput from "../components/PasswordInput";
import { AuthScene, type AuthPromo } from "../../../components/auth/AuthLayout";

type Step = "email" | "code" | "password";
type Busy = "request" | "verify" | "confirm" | null;

// The backend enforces a 60s cooldown for reset requests but still answers 202
// during it. This local cooldown mirrors the default and prevents pointless
// duplicate requests.
const RESET_REQUEST_COOLDOWN_SECONDS = 60;
const FALLBACK_RATE_LIMIT_SECONDS = 60;

function PasswordResetPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [codeResetKey, setCodeResetKey] = useState(0);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy>(null);

  const requestCooldown = useCooldown(
    email ? resetRequestCooldownKey(email) : null
  );
  const actionCooldown = useCooldown(
    email ? resetActionCooldownKey(email) : null
  );

  function clearMessages() {
    setFieldErrors({});
    setError(null);
    setNotice(null);
  }

  function clearResetAttempt() {
    setCode("");
    setResetToken("");
    setCodeResetKey((n) => n + 1);
  }

  function handleEmailChange(e: ChangeEvent<HTMLInputElement>) {
    setEmail(e.target.value);
    clearResetAttempt();
    clearMessages();
  }

  async function handleEmail(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;

    clearMessages();

    const nextEmail = normalizeEmail(email);
    setEmail(nextEmail);

    if (!isValidEmail(nextEmail)) {
      setFieldErrors({ email: "Enter a valid email address." });
      return;
    }

    setBusy("request");
    try {
      await requestPasswordReset(nextEmail);
      clearResetAttempt();
      startCooldown(
        resetRequestCooldownKey(nextEmail),
        RESET_REQUEST_COOLDOWN_SECONDS
      );
      setStep("code");
      setNotice("If that account exists, a reset code has been sent.");
    } catch (err) {
      const apiError = getApiError(err);

      if (apiError.status === 429) {
        startCooldown(
          resetRequestCooldownKey(nextEmail),
          apiError.retryAfterSeconds ?? FALLBACK_RATE_LIMIT_SECONDS
        );
      }

      const fields = authFieldErrors(apiError);
      if (Object.keys(fields).length > 0) {
        setFieldErrors(fields);
      } else if (
        apiError.status === 404 ||
        apiError.code === "NOT_FOUND" ||
        apiError.code === "EMAIL_NOT_FOUND" ||
        apiError.code === "ACCOUNT_NOT_FOUND"
      ) {
        setFieldErrors({
          email: apiError.message || "No account exists with this email.",
        });
      } else {
        setError(apiError.message);
      }
    } finally {
      setBusy(null);
    }
  }

  async function handleCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || actionCooldown.isCoolingDown) return;

    clearMessages();

    if (code.length !== 6) {
      setFieldErrors({ code: "Enter all 6 digits." });
      return;
    }

    setBusy("verify");
    try {
      const token = await verifyPasswordReset(email, code);
      setResetToken(token);
      // Verification restarts the backend's reset-request cooldown because the
      // reset row's createdAt is refreshed when the token is issued.
      startCooldown(
        resetRequestCooldownKey(email),
        RESET_REQUEST_COOLDOWN_SECONDS
      );
      setStep("password");
    } catch (err) {
      const apiError = getApiError(err);
      const fields = authFieldErrors(apiError);

      setFieldErrors(fields);
      if (Object.keys(fields).length === 0) {
        setError(apiError.message);
      }

      if (apiError.code === "INVALID_OR_EXPIRED_CODE") {
        // The token is only issued after a successful verification.
        setResetToken("");
      }

      if (apiError.status === 429) {
        startCooldown(
          resetActionCooldownKey(email),
          apiError.retryAfterSeconds ?? FALLBACK_RATE_LIMIT_SECONDS
        );
      }
    } finally {
      setBusy(null);
    }
  }

  async function handleResend() {
    if (busy || requestCooldown.isCoolingDown) return;

    clearMessages();
    setBusy("request");
    try {
      await requestPasswordReset(email);
      clearResetAttempt();
      startCooldown(
        resetRequestCooldownKey(email),
        RESET_REQUEST_COOLDOWN_SECONDS
      );
      setNotice("If that account exists, a new reset code has been sent.");
    } catch (err) {
      const apiError = getApiError(err);

      if (apiError.status === 429) {
        startCooldown(
          resetRequestCooldownKey(email),
          apiError.retryAfterSeconds ?? FALLBACK_RATE_LIMIT_SECONDS
        );
      }

      setError(apiError.message);
    } finally {
      setBusy(null);
    }
  }

  function handleChangeEmail() {
    clearResetAttempt();
    clearMessages();
    setStep("email");
  }

  async function handlePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || actionCooldown.isCoolingDown) return;

    clearMessages();

    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirmation = String(form.get("confirmPassword") ?? "");

    const problems: Record<string, string> = {};
    const passwordProblem = validatePassword(password);
    if (passwordProblem) problems.password = passwordProblem;

    if (!confirmation) {
      problems.confirmPassword = "Confirm your new password.";
    } else if (password !== confirmation) {
      problems.confirmPassword = "Passwords don’t match.";
    }

    if (Object.keys(problems).length > 0) {
      setFieldErrors(problems);
      return;
    }

    if (!resetToken) {
      setStep("email");
      setError("Your reset session has expired. Request a new code.");
      return;
    }

    setBusy("confirm");
    try {
      await confirmPasswordReset(resetToken, password);

      // The backend revokes every session after a reset. Clear the local
      // session before navigating so GuestRoute cannot bounce a stale user.
      setResetToken("");
      setCode("");
      await logout();

      navigate("/login", {
        replace: true,
        state: { passwordReset: true },
      });
    } catch (err) {
      const apiError = getApiError(err);

      if (apiError.code === "INVALID_OR_EXPIRED_RESET") {
        // The token is consumed, expired, or no longer matches. Drop it and
        // send the person back to request a fresh code.
        clearResetAttempt();
        setStep("email");
        setError("Your password reset has expired. Request a new code.");
      } else if (apiError.code === "VALIDATION_ERROR") {
        setFieldErrors({ password: apiError.message });
      } else {
        if (apiError.status === 429) {
          startCooldown(
            resetActionCooldownKey(email),
            apiError.retryAfterSeconds ?? FALLBACK_RATE_LIMIT_SECONDS
          );
        }
        setError(apiError.message);
      }
    } finally {
      setBusy(null);
    }
  }

  const promo: AuthPromo =
    step === "email"
      ? {
          title: "Locked out? It happens.",
          body: "Enter your email and we’ll send you a link to get back in.",
          cta: { label: "Back to login", to: "/login" },
        }
      : {
          title: "Fresh start.",
          body: "Choose a new password you’ll remember.",
          cta: { label: "Back to login", to: "/login" },
        };

  return (
    <>
      <AuthScene mode="login" promo={promo} />
      <h1 className="auth-title">Reset your password.</h1>
      <p className="auth-lead">
        Use the code sent to your email, then choose a new password.
      </p>
      {step === "email" && (
        <form onSubmit={handleEmail} noValidate>
          <label className="auth-field" htmlFor="reset-email">
            <span className="auth-label">Email</span>
            <input
              className="auth-input"
              id="reset-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={handleEmailChange}
              aria-invalid={Boolean(fieldErrors.email) || undefined}
              required
            />
          </label>
          {fieldErrors.email && (
            <p className="auth-error" role="alert">{fieldErrors.email}</p>
          )}
          <button
            className="auth-btn"
            type="submit"
            disabled={busy !== null || requestCooldown.isCoolingDown}
          >
            {busy === "request"
              ? "Sending…"
              : requestCooldown.isCoolingDown
                ? `Try again in ${formatCooldown(requestCooldown.secondsLeft)}`
                : "Send reset code"}
          </button>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={handleCode} noValidate>
          <div className="auth-field">
            <label className="auth-label" htmlFor="reset-code-1">
              Reset code
            </label>
            <OtpInput
              key={codeResetKey}
              id="reset-code"
              length={6}
              onChange={(value) => {
                setCode(value);
                setFieldErrors({});
                setError(null);
              }}
              invalid={Boolean(fieldErrors.code) || Boolean(error)}
              disabled={busy !== null || actionCooldown.isCoolingDown}
            />
            {fieldErrors.code && (
              <p className="auth-error" role="alert">{fieldErrors.code}</p>
            )}
            <p className="auth-hint">Code sent to {email}.</p>
          </div>
          <button
            className="auth-btn"
            type="submit"
            disabled={busy !== null || actionCooldown.isCoolingDown}
          >
            {busy === "verify"
              ? "Verifying…"
              : actionCooldown.isCoolingDown
                ? `Try again in ${formatCooldown(actionCooldown.secondsLeft)}`
                : "Verify code"}
          </button>
          <div className="auth-actions">
            <button
              type="button"
              className="auth-link"
              onClick={handleResend}
              disabled={busy !== null || requestCooldown.isCoolingDown}
            >
              {busy === "request"
                ? "Sending…"
                : requestCooldown.isCoolingDown
                  ? `Resend code in ${formatCooldown(requestCooldown.secondsLeft)}`
                  : "Resend code"}
            </button>
            <button
              type="button"
              className="auth-link"
              onClick={handleChangeEmail}
              disabled={busy !== null}
            >
              Use a different email
            </button>
          </div>
        </form>
      )}

      {step === "password" && (
        <form onSubmit={handlePassword} noValidate>
          <div className="auth-field">
            <label className="auth-label" htmlFor="reset-password">New password</label>
            <PasswordInput
              id="reset-password"
              name="password"
              minLength={12}
              autoComplete="new-password"
              aria-invalid={Boolean(fieldErrors.password) || undefined}
              required
            />
            {fieldErrors.password ? (
              <p className="auth-error" role="alert">
                {fieldErrors.password}
              </p>
            ) : (
              <p className="auth-hint">Use at least 12 characters.</p>
            )}
          </div>
          <div className="auth-field">
            <label className="auth-label" htmlFor="reset-confirm-password">Confirm new password</label>
            <PasswordInput
              id="reset-confirm-password"
              name="confirmPassword"
              minLength={12}
              autoComplete="new-password"
              aria-invalid={Boolean(fieldErrors.confirmPassword) || undefined}
              required
            />
            {fieldErrors.confirmPassword && (
              <p className="auth-error" role="alert">
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>
          <button
            className="auth-btn"
            type="submit"
            disabled={busy !== null || actionCooldown.isCoolingDown}
          >
            {busy === "confirm"
              ? "Saving…"
              : actionCooldown.isCoolingDown
                ? `Try again in ${formatCooldown(actionCooldown.secondsLeft)}`
                : "Set new password"}
          </button>
        </form>
      )}

      {notice && (
        <p className="auth-alert auth-alert--ok" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="auth-alert" role="alert">
          {error}
        </p>
      )}
      <p className="auth-foot">
        <Link to="/login" className="auth-link">
          Back to login
        </Link>
      </p>
    </>
  );
}

export default PasswordResetPage;
