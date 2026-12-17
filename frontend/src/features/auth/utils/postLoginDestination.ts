interface Destination { pathname?: string; search?: string; hash?: string }

/** Role-dependent destinations go through / so RoleHome uses the fresh identity. */
export function postLoginDestination(from?: Destination): string {
  const pathname = from?.pathname;
  if (!pathname || !pathname.startsWith("/") || pathname.startsWith("//") || pathname.includes("\\")) return "/";
  const transient = ["/login", "/signup", "/change-password", "/verify-email", "/awaiting-approval", "/moderator-rejected", "/invitations"];
  if (transient.includes(pathname.replace(/\/+$/, "")) || pathname.startsWith("/onboarding")) return "/";
  return `${pathname}${from?.search ?? ""}${from?.hash ?? ""}`;
}
