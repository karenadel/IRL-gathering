
import api from "../../../api/client";
import type { Interest } from "../types/outing.types";

export const getInterests = async (): Promise<Interest[]> => {
  const response = await api.get<{ interests: (Interest & { isActive: boolean })[] }>("/interests");

  return response.data.interests.filter((interest) => interest.isActive);
};
