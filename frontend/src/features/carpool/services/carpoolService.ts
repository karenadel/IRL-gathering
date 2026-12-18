import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";
import { refreshNotifications } from "../../notifications/notification-context";
import type {
  CarpoolRequestsResponse,
  CreateCarpoolRidePayload,
  DriverConsentResponse,
  MyCarpoolsResponse,
  MyCarpoolsTab,
  OutingCarpoolRidesResponse,
  PassengerConsentResponse,
  RideRequestStatus,
  RideStatus,
  UpdateCarpoolRidePayload,
} from "../types/carpool.types";

const carpoolBase = (outingId: string) =>
  `${ENDPOINTS.OUTINGS.LIST}/${encodeURIComponent(outingId)}/carpool/rides`;

const rideBase = (outingId: string, rideId: string) =>
  `${carpoolBase(outingId)}/${encodeURIComponent(rideId)}`;

export const getMyCarpools = async (
  params: {
    tab?: MyCarpoolsTab;
    outingId?: string;
    page?: number;
  } = {},
): Promise<MyCarpoolsResponse> => {
  const query: Record<string, string | number> = {
    tab: params.tab ?? "all",
    page: params.page ?? 1,
  };
  if (params.outingId) {
    query.outingId = params.outingId;
  }

  const response = await api.get<MyCarpoolsResponse>(ENDPOINTS.CARPOOLS.MINE, {
    params: query,
  });
  return response.data;
};

export const getOutingCarpoolRides = async (
  outingId: string,
  status: RideStatus | "all" = "all",
  page = 1,
): Promise<OutingCarpoolRidesResponse> => {
  const response = await api.get<OutingCarpoolRidesResponse>(
    carpoolBase(outingId),
    { params: { status, page } },
  );
  return response.data;
};

export const createCarpoolRide = async (
  outingId: string,
  payload: CreateCarpoolRidePayload,
): Promise<{ id: string; rideStatus: RideStatus }> => {
  const response = await api.post<{ id: string; rideStatus: RideStatus }>(
    carpoolBase(outingId),
    payload,
  );
  refreshNotifications();
  return response.data;
};

export const updateCarpoolRide = async (
  outingId: string,
  rideId: string,
  payload: UpdateCarpoolRidePayload,
): Promise<{
  id: string;
  departureAt: string;
  departureArea: string;
  seatCapacity: number;
  rideStatus: RideStatus;
}> => {
  const response = await api.patch<{
    id: string;
    departureAt: string;
    departureArea: string;
    seatCapacity: number;
    rideStatus: RideStatus;
  }>(rideBase(outingId, rideId), payload);
  return response.data;
};

export const closeCarpoolRide = async (
  outingId: string,
  rideId: string,
): Promise<{ id: string; rideStatus: RideStatus }> => {
  const response = await api.patch<{ id: string; rideStatus: RideStatus }>(
    `${rideBase(outingId, rideId)}/close`,
  );
  return response.data;
};

export const cancelCarpoolRide = async (
  outingId: string,
  rideId: string,
): Promise<{ id: string; rideStatus: RideStatus }> => {
  const response = await api.patch<{ id: string; rideStatus: RideStatus }>(
    `${rideBase(outingId, rideId)}/cancel`,
  );
  return response.data;
};

export const requestCarpoolSeat = async (
  outingId: string,
  rideId: string,
): Promise<{ rideId: string; requestStatus: RideRequestStatus }> => {
  const response = await api.post<{
    rideId: string;
    requestStatus: RideRequestStatus;
  }>(`${rideBase(outingId, rideId)}/requests`);
  refreshNotifications();
  return response.data;
};

export const cancelOwnCarpoolRequest = async (
  outingId: string,
  rideId: string,
): Promise<void> => {
  await api.delete(`${rideBase(outingId, rideId)}/requests/me`);
  refreshNotifications();
};

export const getCarpoolRideRequests = async (
  outingId: string,
  rideId: string,
  status: RideRequestStatus | "all" = "all",
  page = 1,
): Promise<CarpoolRequestsResponse> => {
  const response = await api.get<CarpoolRequestsResponse>(
    `${rideBase(outingId, rideId)}/requests`,
    { params: { status, page } },
  );
  return response.data;
};

export const acceptCarpoolSeatRequest = async (
  outingId: string,
  rideId: string,
  studentId: string,
): Promise<{
  rideId: string;
  studentId: string;
  requestStatus: RideRequestStatus;
}> => {
  const response = await api.patch<{
    rideId: string;
    studentId: string;
    requestStatus: RideRequestStatus;
  }>(
    `${rideBase(outingId, rideId)}/requests/${encodeURIComponent(studentId)}/accept`,
  );
  refreshNotifications();
  return response.data;
};

export const rejectCarpoolSeatRequest = async (
  outingId: string,
  rideId: string,
  studentId: string,
): Promise<{
  rideId: string;
  studentId: string;
  requestStatus: RideRequestStatus;
}> => {
  const response = await api.patch<{
    rideId: string;
    studentId: string;
    requestStatus: RideRequestStatus;
  }>(
    `${rideBase(outingId, rideId)}/requests/${encodeURIComponent(studentId)}/reject`,
  );
  refreshNotifications();
  return response.data;
};

export const setPassengerCarpoolConsent = async (
  outingId: string,
  rideId: string,
  consent: boolean,
): Promise<PassengerConsentResponse> => {
  const response = await api.patch<PassengerConsentResponse>(
    `${rideBase(outingId, rideId)}/requests/me/contact-consent`,
    { consent },
  );
  return response.data;
};

export const setDriverCarpoolConsent = async (
  outingId: string,
  rideId: string,
  studentId: string,
  consent: boolean,
): Promise<DriverConsentResponse> => {
  const response = await api.patch<DriverConsentResponse>(
    `${rideBase(outingId, rideId)}/requests/${encodeURIComponent(studentId)}/contact-consent`,
    { consent },
  );
  return response.data;
};
