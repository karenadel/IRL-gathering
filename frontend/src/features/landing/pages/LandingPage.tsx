import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../../auth/hooks/useAuth";
import Logo from "../../../shared/components/Logo";
import IntroOverlay from "../components/IntroOverlay";
import LandingNavbar from "../components/LandingNavbar";
import FeatureStripSection from "../components/FeatureStripSection";
import AboutStorySection from "../components/AboutStorySection";
import DeferredOutingsMap from "../components/DeferredOutingsMap";
import "../styles/landing.css";

export default function LandingPage() {
  const { user } = useAuth();
  const [heroVisible, setHeroVisible] = useState(true);
  const [featuresVisible, setFeaturesVisible] = useState(false);
  const [documentVisible, setDocumentVisible] = useState(
    () => document.visibilityState === "visible",
  );

  useEffect(() => {
    document.documentElement.classList.add("landing-scroll-snap");
    const hero = document.getElementById("home");
    const features = document.getElementById("feature-strip");
    if (!hero || !features || typeof IntersectionObserver === "undefined") {
      document.documentElement.classList.remove("landing-scroll-snap");
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === hero) setHeroVisible(entry.isIntersecting);
          if (entry.target === features) {
            setFeaturesVisible(entry.intersectionRatio >= 0.5);
          }
        }
      },
      { threshold: [0, 0.5] },
    );

    observer.observe(hero);
    observer.observe(features);
    return () => {
      observer.disconnect();
      document.documentElement.classList.remove("landing-scroll-snap");
    };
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
    return !reducedMotion;
  });

  const finishIntro = useCallback(() => {
    setShowIntro(false);
  }, []);

  const isVerifiedStudent = Boolean(
    user && user.role === "student" && user.emailVerified,
  );

  return (
    <main
      className={`irl-landing${heroVisible ? "" : " is-hero-hidden"}${featuresVisible && documentVisible ? " is-features-visible" : ""}${showIntro ? " is-intro-playing" : ""}${showIntro || !heroVisible || !documentVisible ? " is-hero-paused" : ""}`}
    >
      {showIntro && <IntroOverlay onComplete={finishIntro} />}

      <LandingNavbar
        user={user}
        introActive={showIntro}
        onSkipIntro={finishIntro}
      />

      {/* HERO — FIRST CONTACT */}
      <section className="landing-hero landing-hero--refined" id="home">
        <div className="landing-hero-glow" aria-hidden="true" />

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

          </div>

        </div>
      </section>

      {/* FEATURES */}
      <FeatureStripSection />

      <DeferredOutingsMap discoverUrl={isVerifiedStudent ? "/student/discover" : "/signup"} />

      {/* ABOUT */}
      <AboutStorySection />

      {/* FOOTER */}
      <footer className="landing-footer landing-footer--complete">
        <div className="landing-footer__col landing-footer__brand-col">
          <Link to="/" className="landing-footer-brand-link" aria-label="IRL Home">
            <Logo tone="light" className="landing-footer-logo" />
          </Link>
        </div>

        <nav className="landing-footer__nav" aria-label="Footer navigation">
          <a href="#feature-strip">Features</a>
          <a href="#outing-map">Outings map</a>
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
