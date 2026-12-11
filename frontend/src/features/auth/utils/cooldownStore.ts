type Listener = () => void;

// Module-level store so a cooldown survives route changes and component
// remounts without adding localStorage/sessionStorage. A hard refresh clears
// it, but the backend still enforces the real cooldown with a 429.
const cooldowns = new Map<string, number>();
const listeners = new Set<Listener>();

function notify() {
  listeners.forEach((listener) => listener());
}

// Login is limited per IP, so one shared key is the closest local equivalent.
export const LOGIN_COOLDOWN_KEY = "login";

export function verifySendCooldownKey(email: string): string {
  return `verify-send:${email.trim().toLowerCase()}`;
}

export function resetRequestCooldownKey(email: string): string {
  return `reset-request:${email.trim().toLowerCase()}`;
}

export function resetActionCooldownKey(email: string): string {
  return `reset-action:${email.trim().toLowerCase()}`;
}

export function getCooldownRemaining(key: string): number {
  const expiresAt = cooldowns.get(key);
  if (!expiresAt) return 0;

  return Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
}

export function formatCooldown(seconds: number): string {
  const safeSeconds = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = safeSeconds % 60;

  if (minutes === 0) return `${remainder}s`;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

export function startCooldown(key: string, seconds: number): void {
  const safeSeconds = Number.isFinite(seconds)
    ? Math.max(0, Math.floor(seconds))
    : 0;

  if (safeSeconds === 0) {
    cooldowns.delete(key);
  } else {
    cooldowns.set(key, Date.now() + safeSeconds * 1000);
  }

  notify();
}

export function clearCooldown(key: string): void {
  cooldowns.delete(key);
  notify();
}

export function subscribeToCooldowns(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
