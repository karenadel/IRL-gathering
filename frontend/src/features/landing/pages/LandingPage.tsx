import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../../auth/hooks/useAuth";
import Logo from "../../../shared/components/Logo";
import IntroOverlay from "../components/IntroOverlay";
import LandingNavbar from "../components/LandingNavbar";
import DiscoverShowcaseSection from "../components/DiscoverShowcaseSection";
import FeatureStripSection from "../components/FeatureStripSection";
import FeaturesTagsSection from "../components/FeaturesTagsSection";
import AboutStorySection from "../components/AboutStorySection";
import "../styles/landing.css";

const INTRO_SESSION_KEY = "irl-intro-seen";

export default function LandingPage() {
  const { user } = useAuth();
  const heroRef = useRef<HTMLElement>(null);
  const [heroVisible, setHeroVisible] = useState(true);
  const [documentVisible, setDocumentVisible] = useState(() => document.visibilityState === "visible");

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setHeroVisible(entry.isIntersecting));
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const update = () => setDocumentVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const alreadySeen = sessionStorage.getItem(INTRO_SESSION_KEY) === "true";
    return !reducedMotion && !alreadySeen;
  });

  const finishIntro = useCallback(() => {
    sessionStorage.setItem(INTRO_SESSION_KEY, "true");
    setShowIntro(false);
  }, []);

  const isVerifiedStudent = Boolean(
    user && user.role === "student" && user.emailVerified,
  );

  return (
    <main className={`irl-landing${showIntro || !heroVisible || !documentVisible ? " is-hero-paused" : ""}`}>
      <LandingNavbar
        user={user}
        introActive={showIntro}
        onSkipIntro={finishIntro}
      />

      {/* HERO — FIRST CONTACT */}
      <section className="landing-hero landing-hero--refined" id="home" ref={heroRef}>
        <div className="landing-hero-glow" aria-hidden="true" />
        {showIntro && <IntroOverlay onComplete={finishIntro} />}

        {/* Human and virtual hands meet, then gently transition. */}
        <div className="landing-hands-scene" aria-hidden="true">
          <div className="landing-hands-composition">
            {/* Real human hand entering from the left */}
            <img
              src="/images/real_hand.webp?v=2"
              alt=""
              className="landing-hand landing-real-hand"
              draggable="false"
            />

            {/* Virtual holographic hand entering from the right */}
            <img
              src="/images/virtual_hand.webp?v=2"
              alt=""
              className="landing-hand landing-virtual-hand"
              draggable="false"
            />

            {/* Virtual hand transforming into a real human hand */}
            <img
              src="/images/virtual_hand_after_being_real_hand.webp?v=2"
              alt=""
              className="landing-hand landing-transformed-hand"
              draggable="false"
            />

          </div>

        </div>

        <div className="landing-hero-content">
          <span className="landing-eyebrow">IRL — IN REAL LIFE</span>

          <h1>YOUR REAL LIFE IS WAITING.</h1>

          <p>Find your people. Make a plan. Meet in real life.</p>

          <div className="landing-hero-actions">
            <Link
              to={isVerifiedStudent ? "/student/home" : "/signup"}
              className="landing-primary-button"
            >
              {isVerifiedStudent ? "Go to Workspace" : "Join IRL"}{" "}
              <span aria-hidden="true">↗</span>
            </Link>

            {isVerifiedStudent ? (
              <Link to="/student/discover" className="landing-secondary-button">
                Discover Outings <span aria-hidden="true">→</span>
              </Link>
            ) : (
              <a href="#discover" className="landing-secondary-button">
                Discover Outings <span aria-hidden="true">↓</span>
              </a>
            )}
          </div>

        </div>
      </section>

      {/* 4. DISCOVER OUTINGS (REAL DATABASE RECORDS) */}
      <DiscoverShowcaseSection user={user} />

      {/* 5. INFINITE FEATURE IMAGE STRIP (EXACT 12 SUPPLIED ASSETS) */}
      <FeatureStripSection />

      {/* 6. FEATURES (COMPACT ICON TAGS) */}
      <FeaturesTagsSection />

      {/* 7. ABOUT (SHORT MESSAGE + FOUR TEAM NAME TAGS) */}
      <AboutStorySection />

      {/* 8. FOOTER */}
      <footer className="landing-footer landing-footer--complete">
        <div className="landing-footer__col landing-footer__brand-col">
          <Link to="/" className="landing-footer-brand-link" aria-label="IRL Home">
            <Logo tone="light" className="landing-footer-logo" />
          </Link>
        </div>

        <nav className="landing-footer__nav" aria-label="Footer navigation">
          <a href="#discover">Discover</a>
          <a href="#feature-strip">Features</a>
          <a href="#about">About</a>
          <Link to="/login">Login</Link>
          <Link to="/signup">Join IRL</Link>
        </nav>

        <div className="landing-copyright landing-copyright--complete">
          <span>© {new Date().getFullYear()} IRL — IN REAL LIFE</span>
          <span>CAIRO UNIVERSITY</span>
        </div>
      </footer>
    </main>
  );
}
