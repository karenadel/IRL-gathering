import { ACCOUNT_TYPES } from "../config/accountTypes";
import type { SignupAccountType } from "../types/auth.types";

interface Props {
  onPick: (type: SignupAccountType) => void;
  selected?: SignupAccountType | null;
}

function AccountTypeCards({ onPick, selected = null }: Props) {
  return (
    <div className="auth-seg" role="radiogroup" aria-label="Account type">
      {ACCOUNT_TYPES.map((t) => (
        <label key={t.key}>
          <input
            type="radio"
            name="accountType"
            value={t.key}
            checked={selected === t.key}
            onChange={() => onPick(t.key)}
          />
          <span>{t.label}</span>
        </label>
      ))}
    </div>
  );
}

export default AccountTypeCards;
