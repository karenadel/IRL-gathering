
import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";

import type { Interest } from "../types/interests.types";

export const getInterests = async (): Promise<Interest[]> => {
  const response = await api.get<Interest[]>(
    ENDPOINTS.INTERESTS.LIST
  );

  return response.data;
};
