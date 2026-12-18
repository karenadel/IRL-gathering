const FEATURE_IMAGES = [
  {
    src: "/images/feature-discover-outings.webp?v=2",
    title: "Discover Outings",
    alt: "Discover Outings",
  },
  {
    src: "/images/feature-create-host-outings.webp?v=2",
    title: "Create & Host Outings",
    alt: "Create & Host Outings",
  },
  {
    src: "/images/feature-interests-compatibility.webp?v=2",
    title: "Interests & Compatibility",
    alt: "Interests & Compatibility",
  },
  {
    src: "/images/feature-join-requests-attendance.webp?v=2",
    title: "Join Requests & Attendance",
    alt: "Join Requests & Attendance",
  },
  {
    src: "/images/feature-announcements-offers.webp?v=2",
    title: "Announcements & Student Offers",
    alt: "Announcements & Student Offers",
  },
  {
    src: "/images/feature-verification-profiles.webp?v=2",
    title: "Student Verification & Profiles",
    alt: "Student Verification & Profiles",
  },
  {
    src: "/images/feature-privacy-safety.webp?v=2",
    title: "Privacy, Blocking & Safety",
    alt: "Privacy, Blocking & Safety",
  },
  {
    src: "/images/feature-mutual-contact-consent.webp?v=2",
    title: "Mutual Contact Consent",
    alt: "Mutual Contact Consent",
  },
  {
    src: "/images/feature-carpool-rides.webp?v=2",
    title: "Carpool Rides",
    alt: "Carpool Rides",
  },
  {
    src: "/images/feature-reviews-history.webp?v=2",
    title: "Reviews & Participation History",
    alt: "Reviews & Participation History",
  },
  {
    src: "/images/feature-memory-interactions.webp?v=2",
    title: "Memories & Interactions",
    alt: "Memories & Interactions",
  },
  {
    src: "/images/feature-quests-badges.webp?v=2",
    title: "Quests, Points & Badges",
    alt: "Quests, Points & Badges",
  },
] as const;

export default function FeatureStripSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const section = sectionRef.current;
    if (!section || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      setNear(entry.isIntersecting && document.visibilityState === "visible");
      if (entry.isIntersecting) setLoaded(true);
    }, { rootMargin: "200px 0px" });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const update = () => setNear(
      document.visibilityState === "visible" &&
      Boolean(sectionRef.current && sectionRef.current.getBoundingClientRect().top < innerHeight + 200 &&
        sectionRef.current.getBoundingClientRect().bottom > -200)
    );
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return (
    <section
      className="landing-feature-strip-section"
      id="feature-strip"
      aria-labelledby="landing-features-strip-heading"
      ref={sectionRef}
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
        <div className={`landing-feature-strip-track${near ? "" : " is-paused"}`}>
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
                    {loaded ? <img src={item.src} alt={item.alt} loading="lazy" /> : null}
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
import { useEffect, useRef, useState } from "react";
