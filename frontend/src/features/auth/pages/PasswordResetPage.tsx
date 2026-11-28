import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  confirmPasswordReset,
  requestPasswordReset,
  verifyPasswordReset,
} from "../api/auth.api";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import OnboardingLayout from "../../onboarding/components/OnboardingLayout";
import OtpInput from "../components/OtpInput";
import PasswordInput from "../components/PasswordInput";
import "../components/AuthForm.css";

type Step = "email" | "code" | "password";

function PasswordResetPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleEmail(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const nextEmail = String(form.get("email") ?? "").trim();
    setBusy(true);
    setError(null);
    try {
      await requestPasswordReset(nextEmail);
      setEmail(nextEmail);
      setStep("code");
      setNotice("If that account exists, a reset code has been sent.");
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (code.length !== 6) {
      setError("Enter all 6 digits.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setResetToken(await verifyPasswordReset(email, code));
      setStep("password");
      setNotice(null);
    } catch (err) {
      // Stay on this step so the user can correct or resend the OTP.
      setError(getApiError(err).message);
    } finally {
      setBusy(false);
    }
  }

  async function handlePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirmation = String(form.get("confirmPassword") ?? "");
    if (password !== confirmation) {
      setError("Passwords don’t match.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await confirmPasswordReset(resetToken, password);
      navigate("/login", {
        replace: true,
        state: { passwordReset: true },
      });
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await requestPasswordReset(email);
      setCode("");
      setNotice("If that account exists, a new reset code has been sent.");
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <OnboardingLayout
      centered
      title="Reset your password."
      intro="Use the code sent to your email, then choose a new password."
    >
      {step === "email" && (
        <form onSubmit={handleEmail}>
          <div className="form-field">
            <label htmlFor="reset-email">Email</label>
            <input
              id="reset-email"
              name="email"
              type="email"
              autoComplete="email"
              required
            />
          </div>
          <button className="form-submit" type="submit" disabled={busy}>
            {busy ? "Sending…" : "Send reset code"}
          </button>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={handleCode}>
          <div className="form-field">
            <label htmlFor="reset-code-1">Reset code</label>
            <OtpInput
              id="reset-code"
              length={6}
              onChange={(value) => {
                setCode(value);
                setError(null);
              }}
              invalid={Boolean(error)}
              disabled={busy}
            />
          </div>
          <button className="form-submit" type="submit" disabled={busy}>
            {busy ? "Verifying…" : "Verify code"}
          </button>
          <div className="form-actions-row">
            <button type="button" className="link" onClick={handleResend} disabled={busy}>
              Resend code
            </button>
          </div>
        </form>
      )}

      {step === "password" && (
        <form onSubmit={handlePassword}>
          <div className="form-field">
            <label htmlFor="reset-password">New password</label>
            <PasswordInput
              id="reset-password"
              name="password"
              minLength={12}
              autoComplete="new-password"
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="reset-confirm-password">Confirm new password</label>
            <PasswordInput
              id="reset-confirm-password"
              name="confirmPassword"
              minLength={12}
              autoComplete="new-password"
              required
            />
          </div>
          <button className="form-submit" type="submit" disabled={busy}>
            {busy ? "Saving…" : "Set new password"}
          </button>
        </form>
      )}

      {notice && (
        <p className="form-message form-message--ok" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="form-message form-message--err" role="alert">
          {error}
        </p>
      )}
      <p className="auth-switch">
        <Link to="/login" className="link">
          Back to login
        </Link>
      </p>
    </OnboardingLayout>
  );
}

export default PasswordResetPage;
