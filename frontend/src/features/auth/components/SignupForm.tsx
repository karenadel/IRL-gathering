import { useState, type FormEvent, type ReactNode } from "react";

import {
  registerStudent,
  registerOrganizer,
  registerModerator,
} from "../api/auth.api";
import { ACCOUNT_TYPES } from "../config/accountTypes";
import type {
  CurrentUser,
  EmailVerificationResult,
  SignupAccountType,
} from "../types/auth.types";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import {
  isValidEmail,
  isValidUniversityEmail,
  normalizeEmail,
} from "../../../shared/utils/validateUniversityEmail";
import { authFieldErrors } from "../utils/authErrors";
import { validatePassword } from "../utils/passwordPolicy";
import { startCooldown, verifySendCooldownKey } from "../utils/cooldownStore";
import PasswordInput from "./PasswordInput";

interface Props {
  type: SignupAccountType;
  onBack: () => void;
  onRegistered?: (
    user: CurrentUser,
    emailVerification: EmailVerificationResult
  ) => void;
}

interface FieldProps {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}

function Field({ id, label, error, children }: FieldProps) {
  return (
    <div className="auth-field">
      <label className="auth-label" htmlFor={id}>{label}</label>
      {children}
      {error && <p className="auth-error" role="alert">{error}</p>}
    </div>
  );
}

function SignupForm({ type, onBack, onRegistered }: Props) {
  const config = ACCOUNT_TYPES.find((t) => t.key === type)!;

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;

    const form = new FormData(e.currentTarget);
    const get = (key: string) => String(form.get(key) ?? "").trim();
    const password = String(form.get("password") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");
    const email = normalizeEmail(get("email"));

    setErrors({});
    setMessage(null);

    const phoneDigits = get("contact").replace(/[\s-]/g, "").replace(/^0/, "");
    const fullName = get("fullName").replace(/\s+/g, " ");
    const gender = get("gender");

    // Client-side checks mirror the backend validation. confirmPassword is
    // never sent to the API.
    const problems: Record<string, string> = {};

    if (fullName.length < 2) {
      problems.fullName = "Enter your full name.";
    } else if (fullName.length > 150) {
      problems.fullName = "Use 150 characters or fewer.";
    }

    if (!isValidEmail(email)) {
      problems.email = "Enter a valid email address.";
    } else if (type === "student" && !isValidUniversityEmail(email)) {
      problems.email = "Use your @eng-st.cu.edu.eg email.";
    }

    const passwordProblem = validatePassword(password);
    if (passwordProblem) problems.password = passwordProblem;

    if (!confirmPassword) {
      problems.confirmPassword = "Confirm your password.";
    } else if (password !== confirmPassword) {
      problems.confirmPassword = "Passwords don’t match.";
    }

    if (!/^1[0125]\d{8}$/.test(phoneDigits)) {
      problems.contact = "Enter a valid Egyptian mobile number, e.g. 1012345678.";
    }

    if (gender !== "male" && gender !== "female") {
      problems.gender = "Select a gender.";
    }

    if (type === "student") {
      const academicYear = Number(get("academicYear"));
      if (!Number.isInteger(academicYear) || academicYear < 1 || academicYear > 5) {
        problems.academicYear = "Select your academic year.";
      }
    }

    if (Object.keys(problems).length > 0) {
      setErrors(problems);
      return;
    }

    setBusy(true);
    try {
      const account = {
        fullName,
        email,
        password,
        gender: gender as "male" | "female",
        contact: `+20${phoneDigits}`,
      };
      const response =
        type === "student"
          ? await registerStudent({
              ...account,
              academicYear: Number(get("academicYear")),
            })
          : type === "organizer"
            ? await registerOrganizer(account)
            : await registerModerator(account);

      if (
        response.emailVerification.status === "sent" &&
        response.emailVerification.retryAfterSeconds > 0
      ) {
        startCooldown(
          verifySendCooldownKey(email),
          response.emailVerification.retryAfterSeconds
        );
      }

      setMessage({ kind: "ok", text: "Account created." });
      onRegistered?.(response.user, response.emailVerification);
    } catch (err) {
      const apiError = getApiError(err);
      const fieldErrors = authFieldErrors(apiError);

      setErrors(fieldErrors);
      if (Object.keys(fieldErrors).length === 0) {
        setMessage({ kind: "err", text: apiError.message });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" className="auth-link auth-back" onClick={onBack}>
        Change account type
      </button>
      <h1 className="auth-title">Create your account</h1>
      <p className="auth-lead">{config.intro}</p>

      <form onSubmit={handleSubmit} noValidate>
        {type === "student" ? (
          <div className="auth-row">
            <Field id="fullName" label="Full name" error={errors.fullName}>
              <input
                className="auth-input"
                id="fullName"
                name="fullName"
                autoComplete="name"
                aria-invalid={Boolean(errors.fullName) || undefined}
                required
              />
            </Field>
            <Field id="academicYear" label="Academic year" error={errors.academicYear}>
              <select
                className="auth-input"
                id="academicYear"
                name="academicYear"
                defaultValue=""
                aria-invalid={Boolean(errors.academicYear) || undefined}
                required
              >
                <option value="" disabled>
                  Select
                </option>
                {[1, 2, 3, 4, 5].map((y) => (
                  <option key={y} value={y}>
                    Year {y}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        ) : (
          <Field id="fullName" label="Full name" error={errors.fullName}>
            <input
              className="auth-input"
              id="fullName"
              name="fullName"
              autoComplete="name"
              aria-invalid={Boolean(errors.fullName) || undefined}
              required
            />
          </Field>
        )}

        <Field id="email" label="Email" error={errors.email}>
          <input
            className="auth-input"
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder={type === "student" ? "you@eng-st.cu.edu.eg" : undefined}
            aria-invalid={Boolean(errors.email) || undefined}
            required
          />
        </Field>

        <Field id="password" label="Password" error={errors.password}>
          <PasswordInput
            id="password"
            name="password"
            minLength={12}
            autoComplete="new-password"
            aria-invalid={Boolean(errors.password) || undefined}
            required
          />
          {!errors.password && (
            <p className="auth-hint">Use at least 12 characters.</p>
          )}
        </Field>

        <Field id="confirmPassword" label="Confirm password" error={errors.confirmPassword}>
          <PasswordInput
            id="confirmPassword"
            name="confirmPassword"
            minLength={12}
            autoComplete="new-password"
            aria-invalid={Boolean(errors.confirmPassword) || undefined}
            required
          />
        </Field>

        <Field id="gender" label="Gender" error={errors.gender}>
          <select
            className="auth-input"
            id="gender"
            name="gender"
            defaultValue=""
            aria-invalid={Boolean(errors.gender) || undefined}
            required
          >
            <option value="" disabled>
              Select
            </option>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </Field>

        <Field id="contact" label="Phone number" error={errors.contact}>
          <div className="auth-phone">
            <span className="auth-phone__prefix">+20</span>
            <input
              className="auth-input"
              id="contact"
              name="contact"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="1012345678"
              maxLength={11}
              aria-invalid={Boolean(errors.contact) || undefined}
              required
            />
          </div>
        </Field>

        <button className="auth-btn" type="submit" disabled={busy}>
          {busy ? "Please wait…" : config.submitLabel}
        </button>

        {message && (
          <p
            className={
              message.kind === "ok"
                ? "auth-alert auth-alert--ok"
                : "auth-alert"
            }
            role={message.kind === "err" ? "alert" : "status"}
          >
            {message.text}
          </p>
        )}
      </form>
    </div>
  );
}

export default SignupForm;
