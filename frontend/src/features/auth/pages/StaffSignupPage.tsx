import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import api from "../../../api/client";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { useAuth } from "../hooks/useAuth";
import type { CurrentUser, EmailVerificationResult } from "../types/auth.types";
import "../components/AuthForm.css";

export default function StaffSignupPage() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const navigate = useNavigate();
  const { applyUser } = useAuth();
  const [invitation, setInvitation] = useState<{ email: string; proposedRole: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!token) return;
    void api.get<{ email: string; proposedRole: string }>(`/staff-signup/${encodeURIComponent(token)}`)
      .then(({ data }) => setInvitation(data))
      .catch((caught: unknown) => setError(getApiError(caught).message));
  }, [token]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || busy) return;
    const values = new FormData(event.currentTarget);
    const password = String(values.get("password") ?? "");
    if (password !== String(values.get("confirmPassword") ?? "")) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.post<{ user: CurrentUser; emailVerification: EmailVerificationResult }>(
        `/staff-signup/${encodeURIComponent(token)}`, {
          fullName: String(values.get("fullName") ?? ""),
          contact: String(values.get("contact") ?? ""),
          gender: String(values.get("gender") ?? ""),
          password,
        });
      applyUser(data.user);
      navigate("/verify-email", { replace: true,
        state: { emailVerification: data.emailVerification, from: { pathname: "/invitations" } } });
    } catch (caught) {
      setError(getApiError(caught).message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="auth">
    <div className="auth-box" style={{ padding: "2rem", display: "block", maxWidth: 560, margin: "4rem auto" }}>
      <h1>Join IRL staff</h1>
      {!token ? <p>Missing invitation link. Ask the administrator to resend it.</p>
        : error && !invitation ? <p role="alert">{error}</p>
        : !invitation ? <p>Loading invitation…</p>
        : <>
          <p>Invited email: <strong>{invitation.email}</strong></p>
          <p>Proposed role: <strong>{invitation.proposedRole}</strong>. Staff access begins only after email verification and acceptance.</p>
          <form onSubmit={(event) => void submit(event)} className="admin-modal-form">
            <label>Full name <input name="fullName" minLength={2} maxLength={150} required /></label>
            <label>Contact number <input name="contact" required /></label>
            <label>Gender <select name="gender" required><option value="female">Female</option><option value="male">Male</option></select></label>
            <label>Password <input name="password" type="password" minLength={12} required autoComplete="new-password" /></label>
            <label>Confirm password <input name="confirmPassword" type="password" minLength={12} required autoComplete="new-password" /></label>
            {error && <p role="alert">{error}</p>}
            <button type="submit" disabled={busy}>{busy ? "Creating…" : "Create account and verify email"}</button>
          </form>
        </>}
      <p><Link to="/login">Already signed up? Log in</Link></p>
    </div>
  </main>;
}
