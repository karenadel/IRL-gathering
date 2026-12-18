import { Compass, Feather, Heart, Star } from "lucide-react";

const TEAM_NAME_TAGS = [
  {
    id: "tag-jody",
    name: "Jody Ahmed",
    variantClass: "is-tag-rose",
    Icon: Feather,
  },
  {
    id: "tag-karen",
    name: "Karen Adel",
    variantClass: "is-tag-lavender",
    Icon: Compass,
  },
  {
    id: "tag-youmna",
    name: "Youmna Mohamed",
    variantClass: "is-tag-cream",
    Icon: Star,
  },
  {
    id: "tag-yasmine",
    name: "Yasmine Ismail",
    variantClass: "is-tag-blush",
    Icon: Heart,
  },
] as const;

export default function AboutStorySection() {
  return (
    <section
      className="landing-about-simple"
      id="about"
      aria-labelledby="landing-about-heading"
    >
      <div className="landing-about-simple__inner">
        <div className="landing-about-simple__story">
          <h2 className="landing-about-simple__label" id="landing-about-heading">
            ABOUT IRL
          </h2>

          <p className="landing-about-simple__message">
            We created IRL to help you find people who share your interests,
            make plans together, and turn online connections into real-life
            friendships.
          </p>
          <span className="landing-about-simple__signoff">Made for meeting in real life.</span>
        </div>

        <div className="landing-about-simple__team">
          <p className="landing-about-simple__team-label">THE PEOPLE BEHIND IRL</p>
          <ul className="landing-team-nametags" aria-label="IRL Team Members">
            {TEAM_NAME_TAGS.map(({ id, name, variantClass, Icon }) => (
              <li key={id} className={`landing-name-tag ${variantClass}`}>
                <span className="landing-name-tag__tape" aria-hidden="true" />
                <span className="landing-name-tag__pin" aria-hidden="true" />
                <span className="landing-name-tag__tab" aria-hidden="true" />
                <span className="landing-name-tag__frame" aria-hidden="true" />
                <span className="landing-name-tag__content">
                  <Icon
                    size={18}
                    strokeWidth={1.8}
                    className="landing-name-tag__icon"
                    aria-hidden="true"
                  />
                  <span className="landing-name-tag__name">{name}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
