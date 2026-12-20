import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import api from "../../../api/client";
import { AuthScene } from "../../../components/auth/AuthLayout";
import { LoadingState } from "../../../shared/components/PageState";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import PasswordInput from "../components/PasswordInput";
import { useAuth } from "../hooks/useAuth";
import type { CurrentUser, EmailVerificationResult } from "../types/auth.types";
import { validatePassword } from "../utils/passwordPolicy";

const CONTACT_PATTERN = /^\+?[0-9][0-9 ()-]{6,38}$/;

export default function StaffSignupPage() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const navigate = useNavigate();
  const { applyUser } = useAuth();

  const [invitation, setInvitation] = useState<{
    email: string;
    proposedRole: string;
  } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    void api
      .get<{ email: string; proposedRole: string }>(
        `/staff-signup/${encodeURIComponent(token)}`
      )
      .then(({ data }) => {
        if (!cancelled) setInvitation(data);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(getApiError(caught).message);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || busy) return;

    const values = new FormData(event.currentTarget);
    const fullName = String(values.get("fullName") ?? "")
      .trim()
      .replace(/\s+/g, " ");
    const contact = String(values.get("contact") ?? "").trim();
    const gender = String(values.get("gender") ?? "");
    const password = String(values.get("password") ?? "");
    const confirmPassword = String(values.get("confirmPassword") ?? "");

    const problems: Record<string, string> = {};
    if (fullName.length < 2 || fullName.length > 150) {
      problems.fullName = "Enter your full name (2–150 characters).";
    }
    if (!CONTACT_PATTERN.test(contact)) {
      problems.contact = "Enter a valid phone number, e.g. +201012345678.";
    }
    if (gender !== "female" && gender !== "male") {
      problems.gender = "Select a gender.";
    }
    const passwordProblem = validatePassword(password);
    if (passwordProblem) {
      problems.password = passwordProblem;
    }
    if (!confirmPassword) {
      problems.confirmPassword = "Confirm your password.";
    } else if (password !== confirmPassword) {
      problems.confirmPassword = "Passwords don’t match.";
    }

    setFieldErrors(problems);
    setError(null);
    if (Object.keys(problems).length > 0) return;

    setBusy(true);
    try {
      const { data } = await api.post<{
        user: CurrentUser;
        emailVerification: EmailVerificationResult;
      }>(`/staff-signup/${encodeURIComponent(token)}`, {
        fullName,
        contact,
        gender,
        password,
      });

      applyUser(data.user);
      navigate("/verify-email", {
        replace: true,
        state: {
          emailVerification: data.emailVerification,
          from: { pathname: "/invitations" },
        },
      });
    } catch (caught) {
      const apiError = getApiError(caught);
      setFieldErrors(apiError.fieldErrors ?? {});
      if (!apiError.fieldErrors || Object.keys(apiError.fieldErrors).length === 0) {
        setError(apiError.message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AuthScene
        mode="signup"
        promo={{
          title: "Join IRL staff.",
          body: "Set your account details, verify your email, and accept your staff role.",
          cta: { label: "Log in", to: "/login" },
        }}
      />

      <h1 className="auth-title">Join IRL staff</h1>

      {!token ? (
        <>
          <p className="auth-lead">
            Missing invitation link. Ask the administrator to resend your invite.
          </p>
          <p className="auth-foot" style={{ display: "block", textAlign: "left" }}>
            <Link to="/login" className="auth-link">
              Back to login
            </Link>
          </p>
        </>
      ) : error && !invitation ? (
        <>
          <p className="auth-alert" role="alert">
            {error}
          </p>
          <p className="auth-foot" style={{ display: "block", textAlign: "left" }}>
            <Link to="/login" className="auth-link">
              Back to login
            </Link>
          </p>
        </>
      ) : !invitation ? (
        <div className="auth-loading">
          <LoadingState variant="form" message="Checking invitation…" />
        </div>
      ) : (
        <>
          <p className="auth-lead">
            Invited as{" "}
            <strong>
              {invitation.proposedRole === "administrator"
                ? "Administrator"
                : "Moderator"}
            </strong>{" "}
            for <strong>{invitation.email}</strong>. Staff access starts after
            email verification and acceptance.
          </p>

          <form onSubmit={(event) => void submit(event)} noValidate>
            <div className="auth-field">
              <label className="auth-label" htmlFor="staff-fullName">
                Full name
              </label>
              <input
                className="auth-input"
                id="staff-fullName"
                name="fullName"
                minLength={2}
                maxLength={150}
                autoComplete="name"
                aria-invalid={Boolean(fieldErrors.fullName) || undefined}
                required
              />
              {fieldErrors.fullName && (
                <p className="auth-error" role="alert">
                  {fieldErrors.fullName}
                </p>
              )}
            </div>

            <div className="auth-row">
              <div className="auth-field">
                <label className="auth-label" htmlFor="staff-contact">
                  Contact number
                </label>
                <input
                  className="auth-input"
                  id="staff-contact"
                  name="contact"
                  type="tel"
                  autoComplete="tel"
                  placeholder="+201012345678"
                  aria-invalid={Boolean(fieldErrors.contact) || undefined}
                  required
                />
                {fieldErrors.contact && (
                  <p className="auth-error" role="alert">
                    {fieldErrors.contact}
                  </p>
                )}
              </div>

              <div className="auth-field">
                <label className="auth-label" htmlFor="staff-gender">
                  Gender
                </label>
                <select
                  className="auth-input"
                  id="staff-gender"
                  name="gender"
                  defaultValue=""
                  aria-invalid={Boolean(fieldErrors.gender) || undefined}
                  required
                >
                  <option value="" disabled>
                    Select
                  </option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </select>
                {fieldErrors.gender && (
                  <p className="auth-error" role="alert">
                    {fieldErrors.gender}
                  </p>
                )}
              </div>
            </div>

            <div className="auth-field">
              <label className="auth-label" htmlFor="staff-password">
                Password
              </label>
              <PasswordInput
                id="staff-password"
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
              <label className="auth-label" htmlFor="staff-confirm-password">
                Confirm password
              </label>
              <PasswordInput
                id="staff-confirm-password"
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

            <button className="auth-btn" type="submit" disabled={busy}>
              {busy ? "Creating account…" : "Create account & verify email"}
            </button>

            {error && (
              <p className="auth-alert" role="alert">
                {error}
              </p>
            )}

            <p className="auth-foot">
              Already signed up?{" "}
              <Link to="/login" className="auth-link">
                Log in
              </Link>
            </p>
          </form>
        </>
      )}
    </>
  );
}
