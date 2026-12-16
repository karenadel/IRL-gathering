
import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";
import type {
  Venue,
  CreateVenuePayload,
} from "../types/outing.types";

interface VenueListResponse {
  venues: Venue[];
}

export const getVenues = async (
  search?: string,
): Promise<Venue[]> => {
  const response = await api.get<VenueListResponse>(ENDPOINTS.VENUES.LIST, {
    params: search ? { search } : undefined,
  });

  return response.data.venues;
};

export const createVenue = async (
  payload: CreateVenuePayload,
): Promise<Venue> => {
  const response = await api.post<Venue>(ENDPOINTS.VENUES.CREATE, payload);

  return response.data;
};
