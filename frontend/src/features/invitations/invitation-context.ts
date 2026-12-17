import { createContext, useContext } from "react";

export const InvitationContext = createContext<(() => void) | null>(null);

export function useInvitations() {
  const open = useContext(InvitationContext);
  if (!open) throw new Error("useInvitations requires InvitationsProvider");
  return open;
}
