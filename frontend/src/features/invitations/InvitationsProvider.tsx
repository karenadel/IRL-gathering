import { lazy, Suspense, useCallback, useState, type ReactNode } from "react";
import { useAuth } from "../auth/hooks/useAuth";
import { InvitationContext } from "./invitation-context";
const InvitationsDialog = lazy(() => import("./pages/InvitationsPage"));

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
      {user && owner === String(user.id) && <Suspense fallback={null}><InvitationsDialog onClose={close} /></Suspense>}
    </InvitationContext.Provider>
  );
}
