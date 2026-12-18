import InterestChip from "./InterestChip";
import { getCategoryTone } from "./interestCategoryVisuals";

interface InterestItem {
  id: string;
  name: string;
  category: string | null;
  icon?: string | null;
}

interface InterestGroupProps {
  category: string;
  interests: InterestItem[];
}

function InterestGroup({ category, interests }: InterestGroupProps) {
  const tone = getCategoryTone(category);

  return (
    <div className="sp-interest-group">
      <div className="sp-interest-group__heading">
        <span
          className={`sp-interest-group__dot sp-interest-group__dot--${tone}`}
          aria-hidden="true"
        />
        <h3>{category}</h3>
      </div>

      <div className="sp-interest-group__chips">
        {interests.map((interest) => (
          <InterestChip
            key={interest.id}
            name={interest.name}
            category={interest.category}
            icon={interest.icon}
          />
        ))}
      </div>
    </div>
  );
}

export default InterestGroup;
