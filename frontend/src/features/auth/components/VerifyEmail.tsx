import { useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { confirmEmailVerification, sendEmailVerification } from "../api/auth.api";
import { useAuth } from "../hooks/useAuth";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import OtpInput from "./OtpInput";
import "./AuthForm.css";
import "./VerifyEmail.css";

const CODE_LENGTH = 6;

interface Props {
  email: string;
}

// The backend sends the code, checks it and limits resends.
// This screen only collects the code, calls the API and shows what comes back.
function VerifyEmail({ email }: Props) {
  const { applyUser, logout } = useAuth();
  const navigate = useNavigate();
  const formRef = useRef<HTMLFormElement>(null);

  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [rejected, setRejected] = useState(false); // the API said the code was wrong
  const [shakeKey, setShakeKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [sending, setSending] = useState(false);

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
      const fieldMessage = apiError.fieldErrors?.code;
      setCodeError(fieldMessage ?? null);
      setError(fieldMessage ? null : apiError.message);
      setRejected(true);
      setShakeKey((n) => n + 1);
      setVerifying(false);
      focusFirstBox();
    }
  }

  async function handleResend() {
    setSending(true);
    setError(null);
    setNotice(null);
    try {
      await sendEmailVerification();
      setNotice(`We sent a new code to ${email}.`);
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setSending(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="verify">
      <h1>Check your email</h1>
      <p className="form-intro">
        Enter the code we sent you.
      </p>

      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label htmlFor="code-1" id="code-label">
            Verification code
          </label>
          <OtpInput
            id="code"
            length={CODE_LENGTH}
            onChange={handleCodeChange}
            invalid={Boolean(codeError) || rejected}
            disabled={verifying}
            describedBy={codeError ? "code-error" : undefined}
            shakeKey={shakeKey}
          />
          {codeError && (
            <p className="form-field__error" id="code-error">
              {codeError}
            </p>
          )}
        </div>

        <button className="form-submit" type="submit" disabled={verifying}>
          {verifying ? "Verifying…" : "Verify email"}
        </button>

        {error && (
          <p className="form-message form-message--err" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="form-message form-message--ok" role="status">
            {notice}
          </p>
        )}
      </form>

      <div className="form-actions-row">
        <button type="button" className="link" onClick={handleResend} disabled={sending}>
          {sending ? "Sending…" : "Resend code"}
        </button>
        <button type="button" className="link" onClick={handleLogout}>
          Log out
        </button>
      </div>
    </div>
  );
}

export default VerifyEmail;