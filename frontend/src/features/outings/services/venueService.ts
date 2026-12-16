
import api from "../../../api/client";
import type {
  Venue,
  CreateVenuePayload,
} from "../types/outing.types";

export const getVenues = async (
  search?: string,
): Promise<Venue[]> => {
  const response = await api.get<{ venues: Venue[] }>("/venues", {
    params: search ? { search } : undefined,
  });

  return response.data.venues;
};

export const createVenue = async (
  payload: CreateVenuePayload,
): Promise<Venue> => {
  const response = await api.post<Venue>("/venues", payload);

  return response.data;
};
