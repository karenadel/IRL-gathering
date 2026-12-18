import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { RotateCcw } from "lucide-react";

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
    setShowIntro(false);
  }, []);

  const replayIntro = () => {
    sessionStorage.removeItem(INTRO_SESSION_KEY);
    setShowIntro(true);
  };

  const isVerifiedStudent = Boolean(
    user && user.role === "student" && user.emailVerified,
  );

  return (
    <main className={`irl-landing${showIntro || !heroVisible || !documentVisible ? " is-hero-paused" : ""}`}>
      {showIntro && <IntroOverlay onComplete={finishIntro} />}

      <LandingNavbar
        user={user}
        introActive={showIntro}
        onSkipIntro={finishIntro}
      />

      {/* HERO — FIRST CONTACT */}
      <section className="landing-hero landing-hero--refined" id="home" ref={heroRef}>
        <div className="landing-hero-glow" aria-hidden="true" />

        {/* CINEMATIC HUMAN + HOLOGRAPHIC HANDS EXPERIENCE */}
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

            {/* Holographic energy around the virtual hand */}
            <img
              src="/images/effect_of_virtual_hand.webp?v=2"
              alt=""
              className="landing-hand-effect landing-virtual-effect"
              draggable="false"
            />

            {/* Magical shadow when both hands touch */}
            <img
              src="/images/magic_shadow_effect_of_virtual_hand_before_transition.webp?v=2"
              alt=""
              className="landing-hand-effect landing-contact-shadow"
              draggable="false"
            />

            {/* Virtual hand transforming into a real human hand */}
            <img
              src="/images/virtual_hand_after_being_real_hand.webp?v=2"
              alt=""
              className="landing-hand landing-transformed-hand"
              draggable="false"
            />

            {/* Magical sparks and bubbles */}
            <img
              src="/images/spark_buble_magic_effect.webp?v=2"
              alt=""
              className="landing-hand-effect landing-magic-sparks"
              draggable="false"
            />

            {/* Expanding energy waves */}
            <img
              src="/images/wave_circle_pulses.webp?v=2"
              alt=""
              className="landing-hand-effect landing-energy-waves"
              draggable="false"
            />
          </div>

          {/* Central energy glow */}
          <div className="landing-energy-core" />

          {/* Expanding energy rings */}
          <div className="landing-energy-ring landing-energy-ring-one" />
          <div className="landing-energy-ring landing-energy-ring-two" />

          {/* Floating magical particles */}
          <div className="landing-particles">
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>

          {/* Ambient light beam */}
          <div className="landing-light-beam" />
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

          <div className="landing-hero-meta-row">
            <button
              type="button"
              className="landing-replay-intro-btn"
              onClick={replayIntro}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>Replay intro</span>
            </button>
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
          <button
            type="button"
            className="landing-footer__replay"
            onClick={replayIntro}
          >
            Replay Intro
          </button>
        </nav>

        <div className="landing-copyright landing-copyright--complete">
          <span>© {new Date().getFullYear()} IRL — IN REAL LIFE</span>
          <span>CAIRO UNIVERSITY</span>
        </div>
      </footer>
    </main>
  );
}
