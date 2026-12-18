const FEATURE_IMAGES = [
  {
    src: "/images/feature-create-host-outings-optimized.webp",
    title: "Create & Host Outings",
    alt: "Create & Host Outings",
  },
  {
    src: "/images/feature-interests-compatibility-optimized.webp",
    title: "Interests & Compatibility",
    alt: "Interests & Compatibility",
  },
  {
    src: "/images/feature-join-requests-attendance-optimized.webp",
    title: "Join Requests & Attendance",
    alt: "Join Requests & Attendance",
  },
  {
    src: "/images/feature-announcements-offers-optimized.webp",
    title: "Announcements & Student Offers",
    alt: "Announcements & Student Offers",
  },
  {
    src: "/images/feature-verification-profiles-optimized.webp",
    title: "Student Verification & Profiles",
    alt: "Student Verification & Profiles",
  },
  {
    src: "/images/feature-privacy-safety-optimized.webp",
    title: "Privacy, Blocking & Safety",
    alt: "Privacy, Blocking & Safety",
  },
  {
    src: "/images/feature-mutual-contact-consent-optimized.webp",
    title: "Mutual Contact Consent",
    alt: "Mutual Contact Consent",
  },
  {
    src: "/images/feature-carpool-rides-optimized.webp",
    title: "Carpool Rides",
    alt: "Carpool Rides",
  },
  {
    src: "/images/feature-reviews-history-optimized.webp",
    title: "Reviews & Participation History",
    alt: "Reviews & Participation History",
  },
  {
    src: "/images/feature-memory-interactions-optimized.webp",
    title: "Memories & Interactions",
    alt: "Memories & Interactions",
  },
  {
    src: "/images/feature-quests-badges-optimized.webp",
    title: "Quests, Points & Badges",
    alt: "Quests, Points & Badges",
  },
] as const;

export default function FeatureStripSection() {
  return (
    <section
      className="landing-feature-strip-section"
      id="feature-strip"
      aria-labelledby="landing-features-strip-heading"
    >
      <div className="landing-section-heading-wrap">
        <h2
          id="landing-features-strip-heading"
          className="landing-section-heading"
        >
          FEATURES
        </h2>
      </div>

      <div className="landing-feature-strip-viewport">
        <div className="landing-feature-strip-track">
          {[0, 1].map((copyIndex) => (
            <div
              key={copyIndex}
              className="landing-feature-strip-set"
              aria-hidden={copyIndex === 1}
            >
              {FEATURE_IMAGES.map((item) => (
                <figure
                  className="landing-film-polaroid"
                  key={`${copyIndex}-${item.src}`}
                >
                  <div
                    className="landing-film-polaroid__sprockets"
                    aria-hidden="true"
                  >
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="landing-film-polaroid__photo">
                    <img src={item.src} alt={item.alt} loading="lazy" />
                  </div>
                  <figcaption className="landing-film-polaroid__caption">
                    {item.title}
                  </figcaption>
                </figure>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
