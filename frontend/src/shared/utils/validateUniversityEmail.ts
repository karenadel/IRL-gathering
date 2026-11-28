const UNIVERSITY_EMAIL_DOMAIN = "@eng-st.cu.edu.eg";

export function isValidUniversityEmail(email: string): boolean {
  return email
    .trim()
    .toLowerCase()
    .endsWith(UNIVERSITY_EMAIL_DOMAIN);
}