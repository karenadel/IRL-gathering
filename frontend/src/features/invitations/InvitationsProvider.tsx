import { useCallback, useState, type ReactNode } from "react";
import { useAuth } from "../auth/hooks/useAuth";
import { InvitationContext } from "./invitation-context";
import InvitationsDialog from "./pages/InvitationsPage";

export default function InvitationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [owner, setOwner] = useState<string | null>(null);
  const open = useCallback(() => {
    if (user) setOwner(String(user.id));
  }, [user]);
  const close = useCallback(() => setOwner(null), []);

  return (
    <InvitationContext.Provider value={open}>
      {children}
      {user && owner === String(user.id) && <InvitationsDialog onClose={close} />}
    </InvitationContext.Provider>
  );
}
