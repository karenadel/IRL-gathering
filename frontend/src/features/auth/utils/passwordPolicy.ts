// Mirrors the backend password rule exactly:
// - at least 12 JavaScript string characters
// - at most 72 UTF-8 bytes
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_BYTES = 72;

const encoder = new TextEncoder();

export function passwordByteLength(password: string): number {
  return encoder.encode(password).length;
}

export function validatePassword(password: string): string | null {
  if (password.length === 0) return "Enter a password.";

  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  }

  if (passwordByteLength(password) > PASSWORD_MAX_BYTES) {
    return `Use a shorter password (at most ${PASSWORD_MAX_BYTES} bytes).`;
  }

  return null;
}
