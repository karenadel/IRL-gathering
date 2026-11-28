import type { ReactNode } from "react";
import { ACCOUNT_TYPES } from "../config/accountTypes";
import type { SignupAccountType } from "../types/auth.types";
import "./AccountTypeCards.css";

interface Props {
  onPick: (type: SignupAccountType) => void;
}

const svgProps = {
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const ICONS: Record<SignupAccountType, ReactNode> = {
  student: (
    <svg {...svgProps}>
      <path d="M22 9 12 4 2 9l10 5 10-5z" />
      <path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5" />
    </svg>
  ),
  organizer: (
    <svg {...svgProps}>
      <path d="M3 11v2a1 1 0 0 0 1 1h3l8 4V6L7 10H4a1 1 0 0 0-1 1z" />
      <path d="M19 9a4 4 0 0 1 0 6" />
    </svg>
  ),
  moderator: (
    <svg {...svgProps}>
      <path d="M12 3 4 6v6c0 4.4 3.2 7.6 8 9 4.8-1.4 8-4.6 8-9V6l-8-3z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  ),
};

function AccountTypeCards({ onPick }: Props) {
  return (
    <div className="type-cards">
      {ACCOUNT_TYPES.map((t) => (
        <button key={t.key} type="button" className="type-card" onClick={() => onPick(t.key)}>
          <span className="type-card__icon">{ICONS[t.key]}</span>
          <span>
            <strong>{t.label}</strong>
            <small>{t.description}</small>
          </span>
        </button>
      ))}
    </div>
  );
}

export default AccountTypeCards;