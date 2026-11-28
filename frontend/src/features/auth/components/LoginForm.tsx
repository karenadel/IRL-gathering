import { useState, type FormEvent } from "react";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import PasswordInput from "./PasswordInput";
import "./AuthForm.css";

interface Props {
  onLogin: (email: string, password: string) => Promise<void>;
}

function LoginForm({ onLogin }: Props) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setErrors({});
    setMessage(null);
    setBusy(true);
    try {
      await onLogin(String(form.get("email") ?? "").trim(), String(form.get("password") ?? ""));
    } catch (err) {
      const apiError = getApiError(err);
      setErrors(apiError.fieldErrors ?? {});
      setMessage({ kind: "err", text: apiError.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="form-field">
        <label htmlFor="login-email">Email</label>
        <input
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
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
          required
        />
        {errors.password && <p className="form-field__error">{errors.password}</p>}
      </div>

      {/* TODO: hook up once the reset-password route exists */}
      <button type="button" className="link form-forgot">
        Forgot password?
      </button>

      <button className="form-submit" type="submit" disabled={busy}>
        {busy ? "Please wait…" : "Log in"}
      </button>

      {message && (
        <p className={`form-message form-message--${message.kind}`} role="status">
          {message.text}
        </p>
      )}
    </form>
  );
}

export default LoginForm;