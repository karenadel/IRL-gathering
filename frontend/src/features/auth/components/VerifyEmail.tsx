import { useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { confirmEmailVerification, sendEmailVerification } from "../api/auth.api";
import { useAuth } from "../hooks/useAuth";
import { useCooldown } from "../hooks/useCooldown";
import { authFieldErrors } from "../utils/authErrors";
import {
  formatCooldown,
  verifySendCooldownKey,
} from "../utils/cooldownStore";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import OtpInput from "./OtpInput";

const CODE_LENGTH = 6;
const FALLBACK_RESEND_SECONDS = 60;

interface Props {
  email: string;
  initialDeliveryFailed?: boolean;
}

// The backend sends the code, checks it and limits resends.
// This screen only collects the code, calls the API and shows what comes back.
function VerifyEmail({ email, initialDeliveryFailed = false }: Props) {
  const { applyUser, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const formRef = useRef<HTMLFormElement>(null);
  const cooldown = useCooldown(verifySendCooldownKey(email));

  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [rejected, setRejected] = useState(false); // the API said the code was wrong
  const [shakeKey, setShakeKey] = useState(0);
  const [codeResetKey, setCodeResetKey] = useState(0);
  const [error, setError] = useState<string | null>(
    initialDeliveryFailed
      ? "We couldn't send the verification email. Use “Resend code” to try again."
      : null
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [sending, setSending] = useState(false);
  const [attemptsExhausted, setAttemptsExhausted] = useState(false);

  function focusFirstBox() {
    formRef.current?.querySelector<HTMLInputElement>("input")?.focus();
  }

  function handleCodeChange(next: string) {
    setCode(next);
    // Editing the code clears the red state.
    setCodeError(null);
    setRejected(false);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (verifying || sending || attemptsExhausted) return;

    setError(null);
    setNotice(null);

    if (code.length !== CODE_LENGTH) {
      setCodeError(`Enter all ${CODE_LENGTH} digits.`);
      setShakeKey((n) => n + 1);
      focusFirstBox();
      return;
    }
    setCodeError(null);

    setVerifying(true);
    try {
      const response = await confirmEmailVerification({ code });
      // Verified: VerifyEmailRoute sees the updated user and moves on.
      applyUser(response.user);
    } catch (err) {
      const apiError = getApiError(err);

      if (apiError.code === "UNAUTHENTICATED") {
        // Handled centrally by the API client and AuthContext: the local user
        // is cleared and the login page shows the session-ended notice.
        return;
      }

      if (apiError.status === 403) {
        setError(apiError.message);
        setRejected(true);
        setShakeKey((n) => n + 1);
        return;
      }

      const fieldMessage = authFieldErrors(apiError).code ?? null;
      setCodeError(fieldMessage);
      setError(fieldMessage ? null : apiError.message);
      setRejected(true);
      setShakeKey((n) => n + 1);

      if (apiError.code === "TOO_MANY_ATTEMPTS") {
        setAttemptsExhausted(true);
      }

      focusFirstBox();
    } finally {
      setVerifying(false);
    }
  }

  async function handleResend() {
    if (verifying || sending || cooldown.isCoolingDown) return;

    setSending(true);
    setError(null);
    setNotice(null);
    try {
      const response = await sendEmailVerification();
      const seconds = response.emailVerification.retryAfterSeconds;

      if (seconds > 0) cooldown.start(seconds);

      // A resend replaces the previous challenge, so clear the old digits.
      setCode("");
      setCodeError(null);
      setAttemptsExhausted(false);
      setRejected(false);
      setCodeResetKey((n) => n + 1);
      setNotice(`We sent a new code to ${email}.`);
    } catch (err) {
      const apiError = getApiError(err);

      if (apiError.code === "EMAIL_ALREADY_VERIFIED") {
        setNotice("This email is already verified.");
        await refreshUser();
        return;
      }

      if (apiError.code === "UNAUTHENTICATED") {
        // Handled centrally by the API client and AuthContext: the local user
        // is cleared and the login page shows the session-ended notice.
        return;
      }

      if (apiError.status === 429) {
        cooldown.start(apiError.retryAfterSeconds ?? FALLBACK_RESEND_SECONDS);
      }

      setError(apiError.message);
    } finally {
      setSending(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  const resendLabel = sending
    ? "Sending…"
    : cooldown.isCoolingDown
      ? `Resend code in ${formatCooldown(cooldown.secondsLeft)}`
      : "Resend code";

  return (
    <div>
      <h1 className="auth-title">Check your email</h1>
      <p className="auth-lead">
        Enter the 6-digit code we sent to {email}.
      </p>

      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <div className="auth-field">
          <label className="auth-label" htmlFor="code-1" id="code-label">
            Verification code
          </label>
          <OtpInput
            key={codeResetKey}
            id="code"
            length={CODE_LENGTH}
            onChange={handleCodeChange}
            invalid={Boolean(codeError) || rejected}
            disabled={verifying || attemptsExhausted}
            describedBy={codeError ? "code-error" : undefined}
            shakeKey={shakeKey}
          />
          {codeError && (
            <p className="auth-error" id="code-error" role="alert">
              {codeError}
            </p>
          )}
        </div>

        <button
          className="auth-btn"
          type="submit"
          disabled={verifying || sending || attemptsExhausted}
        >
          {verifying ? "Verifying…" : "Verify email"}
        </button>

        {error && (
          <p className="auth-alert" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="auth-alert auth-alert--ok" role="status">
            {notice}
          </p>
        )}
      </form>

      <div className="auth-actions">
        <button
          type="button"
          className="auth-link"
          onClick={handleResend}
          disabled={verifying || sending || cooldown.isCoolingDown}
        >
          {resendLabel}
        </button>
        <button type="button" className="auth-link" onClick={handleLogout}>
          Log out
        </button>
      </div>
    </div>
  );
}

export default VerifyEmail;
