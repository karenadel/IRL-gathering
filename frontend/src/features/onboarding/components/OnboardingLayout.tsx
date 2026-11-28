import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import Logo from "../../../shared/components/Logo";
import "./OnboardingLayout.css";

interface Props {
  title: string;
  intro: string;
  children: ReactNode;
  /** Single centered column instead of the plum side panel. */
  centered?: boolean;
}

/** Plum side with the headline, content on the right. Same look as the auth pages. */
function OnboardingLayout({ title, intro, children, centered }: Props) {
  if (centered) {
    return (
      <div className="onb onb--centered">
        <Link to="/" className="onb__logo" aria-label="IRL home">
          <Logo />
        </Link>

        <main className="onb__center">
          <h1>{title}</h1>
          <p>{intro}</p>
          <div className="onb__center-body">{children}</div>
        </main>
      </div>
    );
  }

  return (
    <div className="onb">
      <Link to="/" className="onb__logo" aria-label="IRL home">
        <Logo />
      </Link>

      <header className="onb__side">
        <h1>{title}</h1>
        <p>{intro}</p>
      </header>

      <main className="onb__main">
        <div className="onb__content">{children}</div>
      </main>
    </div>
  );
}

export default OnboardingLayout;
