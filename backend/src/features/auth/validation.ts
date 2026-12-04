import { AppError } from "../../shared/errors";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTACT_PATTERN = /^\+?[0-9][0-9 ()-]{6,38}$/;
const FACULTY_DOMAIN = "eng-st.cu.edu.eg";
const GENDERS = new Set(["female", "male", "prefer_not_to_say"]);

export function canonicalEmail(value: unknown): string {
  if (typeof value !== "string") {
    throw new AppError(400, "VALIDATION_ERROR", "email is required");
  }

  const email = value.trim().toLowerCase();
  if (email.length === 0 || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    throw new AppError(400, "VALIDATION_ERROR", "Enter a valid email address");
  }

  return email;
}

export function requireFacultyEmail(email: string): void {
  const domain = email.slice(email.lastIndexOf("@") + 1);
  if (domain !== FACULTY_DOMAIN) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `Students must use a @${FACULTY_DOMAIN} email address`,
    );
  }
}

export function fullNameFrom(value: unknown): string {
  if (typeof value !== "string") {
    throw new AppError(400, "VALIDATION_ERROR", "fullName is required");
  }

  const fullName = value.trim().replace(/\s+/g, " ");
  if (fullName.length < 2 || fullName.length > 150) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "fullName must be 2-150 characters",
    );
  }

  return fullName;
}

export function passwordFrom(value: unknown): string {
  if (typeof value !== "string") {
    throw new AppError(400, "VALIDATION_ERROR", "password is required");
  }

  const bytes = Buffer.byteLength(value, "utf8");
  if (value.length < 12 || bytes > 72) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "password must be at least 12 characters and at most 72 UTF-8 bytes",
    );
  }

  return value;
}

export function genderFrom(value: unknown): string {
  if (typeof value !== "string" || !GENDERS.has(value)) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "gender must be female, male or prefer_not_to_say",
    );
  }

  return value;
}

export function contactFrom(value: unknown): string {
  if (typeof value !== "string" || !CONTACT_PATTERN.test(value.trim())) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "contact must be a valid phone number",
    );
  }

  return value.trim();
}

export function academicYearFrom(value: unknown): number {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    (typeof value === "string" && !/^[0-9]+$/.test(value))
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "academicYear must be an integer 0-5",
    );
  }
  const year = Number(value);
  if (!Number.isInteger(year) || year < 0 || year > 5) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "academicYear must be an integer 0-5",
    );
  }

  return year;
}

export function requiredString(
  value: unknown,
  field: string,
  max: number,
): string {
  if (typeof value !== "string") {
    throw new AppError(400, "VALIDATION_ERROR", `${field} is required`);
  }

  const text = value.trim();
  if (text.length === 0 || text.length > max) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `${field} must be 1-${max} characters`,
    );
  }

  return text;
}

export function optionalString(
  value: unknown,
  field: string,
  max: number,
): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new AppError(400, "VALIDATION_ERROR", `${field} must be a string`);
  }

  const text = value.trim();
  if (text.length > max) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `${field} must be at most ${max} characters`,
    );
  }

  return text.length === 0 ? null : text;
}

export function otpCodeFrom(value: unknown): string {
  if (typeof value !== "string" || !/^[0-9]{6}$/.test(value)) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "code must be exactly six digits",
    );
  }

  return value;
}

export function interestIdsFrom(value: unknown): number[] {
  if (!Array.isArray(value) || value.length > 100) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "interestIds must be an array of at most 100 IDs",
    );
  }

  const ids = value.map((item) => {
    if (
      (typeof item !== "number" && typeof item !== "string") ||
      (typeof item === "string" && !/^[1-9][0-9]*$/.test(item))
    ) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "interestIds must contain positive integers",
      );
    }
    const id = Number(item);
    if (!Number.isInteger(id) || id < 1) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "interestIds must contain positive integers",
      );
    }
    return id;
  });

  if (new Set(ids).size !== ids.length) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "interestIds must not contain duplicates",
    );
  }

  return ids;
}
