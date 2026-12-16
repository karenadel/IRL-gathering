import { CalendarCheck, Megaphone, ShieldCheck, UsersRound } from "lucide-react";

const FEATURE_CHAPTERS = [
  {
    code: "01",
    eyebrow: "DISCOVER & PLAN",
    title: "Every outing organized from spark to meetup.",
    description:
      "Search upcoming plans by interest, category, date range, budget, and open seats—then host your own outing in seven guided steps with live join-request management.",
    highlights: [
      "Discover Outings with live availability",
      "Create & Edit Outing 7-step studio",
      "Request to Join & Host Approval controls",
      "Saved Outings bookmarks & reminder toggles",
    ],
    icon: CalendarCheck,
    tone: "is-plum",
  },
  {
    code: "02",
    eyebrow: "PEOPLE & MATCHING",
    title: "Built around shared interests and comfort.",
    description:
      "Select campus interests during onboarding, propose outings at approved venues, and set optional gender and academic-year preferences so every group feels natural.",
    highlights: [
      "Curated & custom student interests",
      "Approved campus venues directory",
      "Academic-year range & gender eligibility",
      "Public student host & attendee profiles",
    ],
    icon: UsersRound,
    tone: "is-pink",
  },
  {
    code: "03",
    eyebrow: "CAMPUS ORGANIZATIONS",
    title: "Verified club announcements & student offers.",
    description:
      "Approved student organizations and campus initiatives manage published announcements, registration links, and student promo details reviewed by moderators.",
    highlights: [
      "Organizer announcement publishing lifecycle",
      "Registration links & promo offer details",
      "Student bookmarking & active filtering",
    ],
    icon: Megaphone,
    tone: "is-lavender",
  },
  {
    code: "04",
    eyebrow: "TRUST & SAFETY",
    title: "Privacy-first by architecture, not as an afterthought.",
    description:
      "Every account verifies a university email address before seeing outings. Exact venue locations remain hidden until a host accepts your join request.",
    highlights: [
      "University email domain OTP verification",
      "Address & map link privacy-gating",
      "Host attendance tracking & outing reports",
      "Block filtering & moderation oversight",
    ],
    icon: ShieldCheck,
    tone: "is-cream",
  },
] as const;

export default function FeaturesEditorialSection() {
  return (
    <section
      className="landing-features-section"
      id="features"
      aria-labelledby="landing-features-heading"
    >
      <div className="landing-section-label" data-reveal>
        <span>04 / PLATFORM FEATURES</span>
        <span>VERIFIED CAPABILITIES</span>
      </div>

      <div className="landing-features-intro" data-reveal>
        <div>
          <p className="landing-overline">WHAT IRL ACTUALLY DELIVERS</p>
          <h2 id="landing-features-heading">
            Built for real campus plans,{" "}
            <span>not endless scrolling.</span>
          </h2>
        </div>

        <p>
          Every capability shown here reflects working features implemented across
          the IRL platform—structured around clarity, safety, and real-world
          follow-through.
        </p>
      </div>

      <div className="landing-features-layout">
        {FEATURE_CHAPTERS.map((chapter) => {
          const Icon = chapter.icon;
          return (
            <article
              key={chapter.code}
              className={`landing-feature-chapter ${chapter.tone}`}
              data-reveal
            >
              <div className="landing-feature-chapter__head">
                <span className="landing-feature-code">{chapter.code}</span>
                <span className="landing-feature-icon" aria-hidden="true">
                  <Icon size={20} strokeWidth={1.9} />
                </span>
              </div>

              <span className="landing-feature-eyebrow">{chapter.eyebrow}</span>
              <h3>{chapter.title}</h3>
              <p className="landing-feature-desc">{chapter.description}</p>

              <ul className="landing-feature-list">
                {chapter.highlights.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
    </section>
  );
}
