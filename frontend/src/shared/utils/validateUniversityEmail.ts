const UNIVERSITY_EMAIL_DOMAIN = "eng-st.cu.edu.eg";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email);

  return (
    normalized.length > 0 &&
    normalized.length <= MAX_EMAIL_LENGTH &&
    EMAIL_PATTERN.test(normalized)
  );
}

export function isValidUniversityEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) return false;

  const domain = normalized.slice(normalized.lastIndexOf("@") + 1);
  return domain === UNIVERSITY_EMAIL_DOMAIN;
}
