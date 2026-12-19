import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";

import Logo from "../../../shared/components/Logo";
import ThemeToggle from "../../../shared/theme/ThemeToggle";
import type { CurrentUser } from "../../auth/types/auth.types";

interface LandingNavbarProps {
  user?: CurrentUser | null;
  introActive?: boolean;
  onSkipIntro?: () => void;
}

const SECTION_LINKS = [
  { id: "home", label: "Home", prominent: false },
  { id: "feature-strip", label: "Features", prominent: false },
  { id: "outing-map", label: "Discover", prominent: false },
  { id: "about", label: "About", prominent: false },
] as const;

function workspaceDestination(user: CurrentUser): string {
  switch (user.role) {
    case "administrator":
      return "/admin/overview";
    case "moderator":
      return "/moderator/overview";
    case "organizer":
      return "/organizer/announcements";
    default:
      return "/student/home";
  }
}

export default function LandingNavbar({
  user = null,
  introActive = false,
  onSkipIntro,
}: LandingNavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 32);

      let current = "";
      for (const item of SECTION_LINKS) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= 160 && rect.bottom >= 120) {
          current = item.id;
        }
      }
      setActiveSection(current);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const handleAnchor = (sectionId: string) => {
    setMobileOpen(false);
    if (introActive && onSkipIntro) {
      onSkipIntro();
    }
    const target = document.getElementById(sectionId);
    if (target) {
      window.setTimeout(
        () => {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        },
        introActive ? 80 : 0,
      );
    }
  };

  return (
    <header
      className={`landing-navbar ${scrolled ? "is-scrolled" : ""} ${
        introActive ? "is-over-intro" : ""
      }`}
    >
      <Link
        to="/"
        className={`landing-brand ${introActive ? "is-brand-subdued" : ""}`}
        aria-label="IRL — In Real Life Home"
        onClick={() => {
          setMobileOpen(false);
          if (introActive && onSkipIntro) onSkipIntro();
        }}
      >
        <Logo tone="light" className="landing-brand-svg" />
        <span className="landing-brand-caption">IN REAL LIFE</span>
      </Link>

      <nav className="landing-nav-links" aria-label="Main navigation">
        {SECTION_LINKS.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            className={`${item.prominent ? "landing-nav-discover" : ""} ${
              activeSection === item.id ? "is-active" : ""
            }`.trim()}
            onClick={(event) => {
              event.preventDefault();
              handleAnchor(item.id);
            }}
          >
            {item.label}
          </a>
        ))}
      </nav>

      <div className="landing-nav-actions">
        <ThemeToggle tone="dark" />
        {user ? (
          <Link
            to={workspaceDestination(user)}
            className="landing-signup-link"
            onClick={() => {
              if (introActive && onSkipIntro) onSkipIntro();
            }}
          >
            Open workspace <span aria-hidden="true">→</span>
          </Link>
        ) : (
          <>
            <Link
              to="/login"
              className="landing-login-link"
              onClick={() => {
                if (introActive && onSkipIntro) onSkipIntro();
              }}
            >
              Login
            </Link>
            <Link
              to="/signup"
              className="landing-signup-link"
              onClick={() => {
                if (introActive && onSkipIntro) onSkipIntro();
              }}
            >
              Join IRL <span aria-hidden="true">↗</span>
            </Link>
          </>
        )}

        <button
          type="button"
          className="landing-nav-mobile-toggle"
          aria-expanded={mobileOpen}
          aria-controls="landing-mobile-menu"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {mobileOpen && (
        <div
          id="landing-mobile-menu"
          className="landing-mobile-menu"
          role="dialog"
          aria-label="Mobile navigation"
        >
          <div className="landing-mobile-menu__links">
            {SECTION_LINKS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(event) => {
                  event.preventDefault();
                  handleAnchor(item.id);
                }}
              >
                {item.label}
              </a>
            ))}
          </div>
          <div className="landing-mobile-menu__actions">
            {user ? (
              <Link
                to={workspaceDestination(user)}
                className="landing-primary-button"
                onClick={() => setMobileOpen(false)}
              >
                Open workspace →
              </Link>
            ) : (
              <>
                <Link
                  to="/signup"
                  className="landing-primary-button"
                  onClick={() => setMobileOpen(false)}
                >
                  Join IRL ↗
                </Link>
                <Link
                  to="/login"
                  className="landing-secondary-button"
                  onClick={() => setMobileOpen(false)}
                >
                  Login
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
