
import { getInterests as getSharedInterests } from "../../interests/api/interests.api";
import type { Interest } from "../types/outing.types";

export const getInterests = async (): Promise<Interest[]> => {
  const interests = await getSharedInterests();

  return interests.filter((interest) => interest.isActive).map((interest) => ({
    id: String(interest.id),
    name: interest.name,
    icon: interest.icon,
    category: interest.category,
    isCustom: interest.isCustom,
  }));
};
