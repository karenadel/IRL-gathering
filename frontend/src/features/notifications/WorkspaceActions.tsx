import { Link } from "react-router-dom";
import { useAuth } from "../auth/hooks/useAuth";
import ProfileAvatar from "../../shared/components/ProfileAvatar";
import NotificationBell from "./NotificationBell";

export default function WorkspaceActions({ tone = "light" }: { tone?: "light" | "dark" }) {
  const { user } = useAuth();
  return <div className={`workspace-account-actions workspace-account-actions--${tone}`}><NotificationBell/><Link to="/profile" className="workspace-profile-link" aria-label="Your profile"><ProfileAvatar name={user?.fullName} imageUrl={user?.profilePhotoUrl}/></Link></div>;
}
