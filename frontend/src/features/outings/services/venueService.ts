
import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";
import type {
  Venue,
  CreateVenuePayload,
} from "../types/outing.types";

interface VenueListResponse {
  venues: Venue[];
}

export const getEditableVenue = async (id: string): Promise<Venue> =>
  (await api.get<Venue>(ENDPOINTS.VENUES.DETAIL(id))).data;

export const updateVenue = async (id: string, payload: CreateVenuePayload): Promise<Venue> =>
  (await api.patch<Venue>(ENDPOINTS.VENUES.DETAIL(id), payload)).data;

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
