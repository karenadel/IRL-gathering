import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/hooks/useAuth";
import { useInvitations } from "./invitation-context";

// Keep email and older invitation links working inside the user's workspace.
export default function InvitationRedirect() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const open = useInvitations();
  useEffect(() => {
    open();
    const home = user?.role === "administrator" ? "/admin/overview"
      : user?.role === "moderator" ? "/moderator/overview"
      : user?.role === "organizer" ? "/organizer/announcements" : "/student/home";
    navigate(home, { replace: true });
  }, [open, navigate, user?.role]);
  return null;
}
