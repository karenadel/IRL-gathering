import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Award,
  CheckCircle2,
  MapPin,
  RotateCw,
  Sparkles,
  Users,
} from "lucide-react";
import "./about-outing.css";

function LinkedInIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M19 3A2 2 0 0 1 21 5v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
    </svg>
  );
}

interface TeamMember {
  id: string;
  name: string;
  role: string;
  vibe: string;
  avatarUrl: string;
  linkedinUrl: string;
  variantClass: string;
}

const TEAM_MEMBERS: readonly TeamMember[] = [
  {
    id: "tag-jody",
    name: "Jody Ahmed",
    role: "100-Commit Legend",
    vibe: "Always responsible, waits for 100 commits before pushing, borrows Antigravity accounts & gets roasted by Youmna for apologizing.",
    avatarUrl: "/images/team/jody.jpg",
    linkedinUrl: "https://www.linkedin.com/in/jody-ahmed-reda2006",
    variantClass: "is-tag-rose",
  },
  {
    id: "tag-karen",
    name: "Karen Adel",
    role: "Precise Workaholic",
    vibe: "Unique mind, elite playlist, somehow ships razor-sharp work while peacefully napping through lectures.",
    avatarUrl: "/images/team/karen.jpg",
    linkedinUrl: "https://www.linkedin.com/in/karenadel/",
    variantClass: "is-tag-lavender",
  },
  {
    id: "tag-youmna",
    name: "Youmna Mohamed",
    role: "Wrong Lyricist",
    vibe: 'Forever "ray2a", practically lives on Discord getting work done, sings every song confidently wrong & drops iconic bad drawings.',
    avatarUrl: "/images/team/youmna.jpg",
    linkedinUrl: "https://www.linkedin.com/in/youmna-mohamed-a891bb349",
    variantClass: "is-tag-cream",
  },
  {
    id: "tag-yasmine",
    name: "Jasmine Ismail",
    role: "Chief Perfectionist",
    vibe: 'Hard to please. Says "ermy el mashroo3 da fel zebala", then rebuilds it better. Cat lover "lel asaf".',
    avatarUrl: "/images/team/jasmine.jpg",
    linkedinUrl: "https://www.linkedin.com/in/jasmine-ismailx6",
    variantClass: "is-tag-blush",
  },
] as const;

export default function AboutStorySection() {
  const [flippedId, setFlippedId] = useState<string | null>(null);

  const toggleFlip = (id: string) => {
    setFlippedId((current) => (current === id ? null : id));
  };

  return (
    <section
      className="landing-about-outing"
      id="about"
      aria-labelledby="landing-about-heading"
    >
      <div className="landing-about-outing__inner">
        {/* Left: Outing #000 ticket — tells our story using IRL's own artifact */}
        <article className="about-ticket" aria-labelledby="landing-about-heading">
          <div className="about-ticket__top">
            <span className="about-ticket__code">OUTING #000</span>
            <span className="about-ticket__status">
              <CheckCircle2 size={13} aria-hidden="true" />
              Completed
            </span>
          </div>

          <p className="about-ticket__eyebrow">ABOUT IRL</p>
          <h2 className="about-ticket__title" id="landing-about-heading">
            Build <em>IRL</em>
          </h2>

          <div className="about-ticket__meta" aria-label="Outing details">
            <span>
              <MapPin size={14} aria-hidden="true" />
              Cairo University · Giza
            </span>
            <span>
              <Users size={14} aria-hidden="true" />
              4 / 4 seats filled
            </span>
            <span>
              <Sparkles size={14} aria-hidden="true" />
              Campus Build
            </span>
          </div>

          <p className="about-ticket__message">
            We created IRL to help you find people who share your interests,
            make plans together, and turn online connections into real-life
            friendships.
          </p>

          <div className="about-ticket__perforation" aria-hidden="true" />

          <div className="about-ticket__bottom">
            <div className="about-ticket__hosts">
              <div className="about-ticket__avatars">
                {TEAM_MEMBERS.map((member) => (
                  <img
                    key={member.id}
                    src={member.avatarUrl}
                    alt={member.name}
                    className={`about-ticket__avatar ${member.variantClass}`}
                    loading="lazy"
                    decoding="async"
                  />
                ))}
              </div>
              <div className="about-ticket__host-copy">
                <strong>Hosted by the IRL team</strong>
                <span>
                  <Award size={12} aria-hidden="true" />
                  Badge unlocked: Shipped in real life
                </span>
              </div>
            </div>

            <Link to="/signup" className="about-ticket__cta">
              Start your own outing
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </article>

        {/* Right: Pinned name-tag board — flip each tag or jump straight to LinkedIn */}
        <div className="about-board">
          <div className="about-board__head">
            <p className="about-board__label">THE CO-HOSTS BEHIND IRL</p>
            <span className="about-board__hint">Tap a tag to flip · Connect on LinkedIn</span>
          </div>

          <ul className="about-board__grid" aria-label="IRL Team Members">
            {TEAM_MEMBERS.map(({ id, name, role, vibe, avatarUrl, linkedinUrl, variantClass }) => {
              const isFlipped = flippedId === id;
              return (
                <li
                  key={id}
                  className={`about-tag ${variantClass}${isFlipped ? " is-flipped" : ""}`}
                >
                  <span className="about-tag__tape" aria-hidden="true" />
                  <span className="about-tag__pin" aria-hidden="true" />
                  <span className="about-tag__tab" aria-hidden="true" />

                  <div className="about-tag__card">
                    {/* Front face */}
                    <div className="about-tag__face about-tag__face--front">
                      <span className="about-tag__frame" aria-hidden="true" />
                      <a
                        href={linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="about-tag__linkedin-badge"
                        aria-label={`${name} on LinkedIn (opens in new tab)`}
                        title={`${name} on LinkedIn`}
                      >
                        <LinkedInIcon size={14} />
                      </a>

                      <button
                        type="button"
                        className="about-tag__trigger"
                        aria-expanded={isFlipped}
                        aria-label={`Flip ${name}'s card`}
                        onClick={() => toggleFlip(id)}
                      >
                        <span className="about-tag__identity">
                          <img
                            src={avatarUrl}
                            alt=""
                            className="about-tag__avatar"
                            loading="lazy"
                            decoding="async"
                          />
                          <span className="about-tag__name">{name}</span>
                        </span>
                        <span className="about-tag__sub">
                          <span>{role}</span>
                          <RotateCw size={11} aria-hidden="true" />
                        </span>
                      </button>
                    </div>

                    {/* Back face */}
                    <div className="about-tag__face about-tag__face--back">
                      <span className="about-tag__frame" aria-hidden="true" />
                      <button
                        type="button"
                        className="about-tag__back-close"
                        aria-label={`Flip ${name}'s card back`}
                        onClick={() => toggleFlip(id)}
                      >
                        <RotateCw size={13} aria-hidden="true" />
                      </button>
                      <span className="about-tag__back-name">{name}</span>
                      <p className="about-tag__vibe">{vibe}</p>
                      <a
                        href={linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="about-tag__linkedin-cta"
                      >
                        <LinkedInIcon size={13} />
                        LinkedIn
                        <ArrowUpRight size={13} aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
