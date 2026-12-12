
import api from "../../../api/client";
import type { Interest } from "../types/outing.types";

export const getInterests = async (): Promise<Interest[]> => {
  const response = await api.get<Interest[]>("/interests");

  return response.data;
};
