export type RideStatus = "open" | "closed" | "cancelled";
export type RideRequestStatus = "pending" | "accepted" | "rejected" | "cancelled";
export type MyCarpoolsTab = "all" | "offered" | "joined";

export interface CarpoolPagination {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface CarpoolRide {
  id: string;
  departureAt: string;
  departureArea: string;
  seatCapacity: number;
  acceptedPassengers: number;
  availableSeats: number;
  rideStatus: RideStatus;
  driver: {
    id: string;
    name: string;
  };
  isDriver: boolean;
  myRequestStatus: RideRequestStatus | null;
  passengerContactConsent: boolean;
  driverContactConsent: boolean;
  driverContact: string | null;
}

export interface CarpoolOutingContext {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  status: string;
  venueName: string;
  generalArea: string | null;
}

export interface MyCarpoolRide extends CarpoolRide {
  outing: CarpoolOutingContext;
}

export interface MyCarpoolsOutingOption {
  id: string;
  title: string;
  startAt: string;
}

export interface OutingCarpoolRidesResponse {
  rides: CarpoolRide[];
  pagination: CarpoolPagination;
}

export interface MyCarpoolsResponse {
  rides: MyCarpoolRide[];
  outingOptions: MyCarpoolsOutingOption[];
  pagination: CarpoolPagination;
}

export interface CarpoolRequestItem {
  studentId: string;
  fullName: string;
  requestedAt: string;
  requestStatus: RideRequestStatus;
  passengerContactConsent: boolean;
  driverContactConsent: boolean;
  passengerContact: string | null;
}

export interface CarpoolRequestsResponse {
  requests: CarpoolRequestItem[];
  pagination: CarpoolPagination;
}

export interface CreateCarpoolRidePayload {
  departureAt: string;
  departureArea: string;
  seatCapacity: number;
}

export type UpdateCarpoolRidePayload = Partial<CreateCarpoolRidePayload>;

export interface PassengerConsentResponse {
  rideId: string;
  passengerContactConsent: boolean;
  driverContactConsent: boolean;
  driverContact: string | null;
}

export interface DriverConsentResponse {
  rideId: string;
  studentId: string;
  passengerContactConsent: boolean;
  driverContactConsent: boolean;
  passengerContact: string | null;
}
