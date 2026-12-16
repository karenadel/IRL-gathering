import {
  BookmarkCheck,
  CalendarPlus,
  Compass,
  History,
  Megaphone,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UsersRound,
} from "lucide-react";

const IMPLEMENTED_FEATURES = [
  { label: "Student Verification & Profiles", Icon: UserCheck },
  { label: "Interests & Compatibility", Icon: Sparkles },
  { label: "Discover Outings", Icon: Compass },
  { label: "Create & Host Outings", Icon: CalendarPlus },
  { label: "Join Requests & Attendance", Icon: UsersRound },
  { label: "Saved Outings & Reminders", Icon: BookmarkCheck },
  { label: "Participation History", Icon: History },
  { label: "Announcements & Student Offers", Icon: Megaphone },
  { label: "Mutual Contact Consent", Icon: PhoneCall },
  { label: "Privacy, Blocking & Safety", Icon: ShieldCheck },
] as const;

export default function FeaturesTagsSection() {
  return (
    <section
      className="landing-features-section"
      id="features"
      aria-label="Verified IRL platform capabilities"
    >
      <ul className="landing-feature-tags" aria-label="Verified IRL features">
        {IMPLEMENTED_FEATURES.map(({ label, Icon }) => (
          <li key={label} className="landing-feature-tag">
            <Icon size={16} strokeWidth={1.9} aria-hidden="true" />
            <span>{label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
