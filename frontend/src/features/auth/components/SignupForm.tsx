import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { registerStudent, registerOrganizer } from "../api/auth.api";
import { ACCOUNT_TYPES } from "../config/accountTypes";
import type { CurrentUser, SignupAccountType } from "../types/auth.types";
import { getInterests } from "../../interests/api/interests.api";
import type { Interest } from "../../interests/types/interests.types";
import { getApiError } from "../../../shared/utils/getErrorMessage";
import { isValidUniversityEmail } from "../../../shared/utils/validateUniversityEmail";
import PasswordInput from "./PasswordInput";
import "./AuthForm.css";

interface Props {
  type: SignupAccountType;
  onBack: () => void;
  onRegistered?: (user: CurrentUser) => void;
}

interface FieldProps {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}

function Field({ id, label, error, children }: FieldProps) {
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && <p className="form-field__error">{error}</p>}
    </div>
  );
}

function SignupForm({ type, onBack, onRegistered }: Props) {
  const config = ACCOUNT_TYPES.find((t) => t.key === type)!;

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [interests, setInterests] = useState<Interest[]>([]);
  const [selected, setSelected] = useState<number[]>([]);

  // Load interests only for the student form
  useEffect(() => {
    if (type !== "student") return;
    let cancelled = false;

    getInterests()
      .then((list) => {
        if (!cancelled) setInterests(list);
      })
      .catch(() => {
        if (!cancelled) setMessage({ kind: "err", text: "Couldn’t load interests." });
      });

    return () => {
      cancelled = true;
    };
  }, [type]);

  function toggleInterest(id: number) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const get = (key: string) => String(form.get(key) ?? "").trim();
    const password = String(form.get("password") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");

    setErrors({});
    setMessage(null);

    // TODO: no confirmed backend route for moderator requests yet.
    if (type === "moderator") {
      setMessage({ kind: "err", text: "Moderator requests aren’t available yet." });
      return;
    }
    const phoneDigits = get("contact").replace(/[\s-]/g, "").replace(/^0/, "");

    // Client-side checks. confirmPassword is never sent to the API.
    const problems: Record<string, string> = {};
    if (type === "student" && !isValidUniversityEmail(get("email"))) {
      problems.email = "Use your @eng-st.cu.edu.eg email.";
    }
    if (type === "student" && !/^1[0125]\d{8}$/.test(phoneDigits)) {
      problems.contact = "Enter a valid Egyptian mobile number, e.g. 1012345678.";
    }
    if (password !== confirmPassword) {
      problems.confirmPassword = "Passwords don’t match.";
    }
    if (Object.keys(problems).length > 0) {
      setErrors(problems);
      return;
    }

    setBusy(true);
    try {
      const response =
        type === "student"
          ? await registerStudent({
              fullName: get("fullName"),
              email: get("email"),
              password,
              gender: get("gender") as "male" | "female",
              contact: `+20${phoneDigits}`,
              academicYear: Number(get("academicYear")),
              interestIds: selected,
            })
          : await registerOrganizer({
              organizationName: get("organizationName"),
              email: get("email"),
              password,
              description: get("description"),
            });

      setMessage({ kind: "ok", text: "Account created." });
      onRegistered?.(response.user); // use response.user to decide the next screen
    } catch (err) {
      const apiError = getApiError(err);
      setErrors(apiError.fieldErrors ?? {});
      setMessage({ kind: "err", text: apiError.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" className="form-back" onClick={onBack}>
        Change account type
      </button>
      <h1>Create your account</h1>
      <p className="form-intro">{config.intro}</p>

      <form onSubmit={handleSubmit}>
        {type === "organizer" ? (
          <Field id="organizationName" label="Organization name" error={errors.organizationName}>
            <input id="organizationName" name="organizationName" required />
          </Field>
        ) : (
          <Field id="fullName" label="Full name" error={errors.fullName}>
            <input id="fullName" name="fullName" autoComplete="name" required />
          </Field>
        )}

        <Field id="email" label="Email" error={errors.email}>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder={type === "student" ? "you@eng-st.cu.edu.eg" : undefined}
            required
          />
        </Field>

        <Field id="password" label="Password" error={errors.password}>
          <PasswordInput
            id="password"
            name="password"
            minLength={8}
            autoComplete="new-password"
            required
          />
        </Field>

        <Field id="confirmPassword" label="Confirm password" error={errors.confirmPassword}>
          <PasswordInput
            id="confirmPassword"
            name="confirmPassword"
            minLength={8}
            autoComplete="new-password"
            required
          />
        </Field>

        {type === "student" && (
          <>
            <Field id="academicYear" label="Academic year" error={errors.academicYear}>
              <select id="academicYear" name="academicYear" defaultValue="" required>
                <option value="" disabled>
                  Select
                </option>
                {[1, 2, 3, 4].map((y) => (
                  <option key={y} value={y}>
                    Year {y}
                  </option>
                ))}
              </select>
            </Field>
                            <Field id="gender" label="Gender" error={errors.gender}>
              <select id="gender" name="gender" defaultValue="" required>
                <option value="" disabled>
                  Select
                </option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </Field>

            <Field id="contact" label="Phone number" error={errors.contact}>
              <div className="phone-input">
                <span className="phone-input__prefix">+20</span>
                <input
                  id="contact"
                  name="contact"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="1012345678"
                  maxLength={11}
                  required
                />
              </div>
            </Field>


            <div className="form-field">
              <label>Interests</label>
              <div className="chips">
                {interests.map((i) => (
                  <button
                    key={i.interestId}
                    type="button"
                    className={`chip ${selected.includes(i.interestId) ? "chip--on" : ""}`}
                    aria-pressed={selected.includes(i.interestId)}
                    onClick={() => toggleInterest(i.interestId)}
                  >
                    {i.interestName}
                  </button>
                ))}
              </div>
              {errors.interestIds && <p className="form-field__error">{errors.interestIds}</p>}
            </div>
          </>
        )}

        {type === "organizer" && (
          <Field id="description" label="Description" error={errors.description}>
            <textarea id="description" name="description" rows={3} required />
          </Field>
        )}

        <button className="form-submit" type="submit" disabled={busy}>
          {busy ? "Please wait…" : config.submitLabel}
        </button>

        {message && (
          <p className={`form-message form-message--${message.kind}`} role="status">
            {message.text}
          </p>
        )}
      </form>
    </div>
  );
}

export default SignupForm;