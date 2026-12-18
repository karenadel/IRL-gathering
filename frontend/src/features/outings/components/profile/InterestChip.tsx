import { interestEmoji } from "../../../interests/utils/interestCategoryEmoji";
import { getCategoryTone } from "./interestCategoryVisuals";

interface InterestChipProps {
  name: string;
  category: string | null;
  icon?: string | null;
}

function InterestChip({ name, category, icon }: InterestChipProps) {
  const tone = getCategoryTone(category);

  return (
    <span className={`sp-interest-chip sp-interest-chip--${tone}`}>
      <span className="sp-interest-chip__emoji" aria-hidden="true">
        {interestEmoji(name, category, icon)}
      </span>
      <span className="sp-interest-chip__name">{name}</span>
    </span>
  );
}

export default InterestChip;
