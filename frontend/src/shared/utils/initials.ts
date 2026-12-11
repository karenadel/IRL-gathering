/** Two-letter initials from a display name, e.g. "Mona Ahmed" -> "MA". */
export function getInitials(
  name: string | null | undefined,
  fallback = "OR"
): string {
  const initials = (name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return initials || fallback;
}
