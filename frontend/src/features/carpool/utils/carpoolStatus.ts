import type { RideRequestStatus, RideStatus } from "../types/carpool.types";

export type RideFilterValue = RideStatus | "all";

export interface OfferEligibilityInput {
  outingOpenNotEnded: boolean;
  alreadyHasOfferedRide: boolean;
  alreadyAcceptedPassenger: boolean;
}

export interface OfferButtonPlacementInput extends OfferEligibilityInput {
  isLoading: boolean;
  filteredRidesCount: number;
}

export function hasActiveOfferedRide(
  rides: ReadonlyArray<{ isDriver: boolean; rideStatus: RideStatus }>,
): boolean {
  return rides.some(
    (ride) => ride.isDriver && ride.rideStatus !== "cancelled",
  );
}

export function hasAcceptedPassengerRide(
  rides: ReadonlyArray<{
    isDriver: boolean;
    rideStatus: RideStatus;
    myRequestStatus: RideRequestStatus | null;
  }>,
): boolean {
  return rides.some(
    (ride) =>
      !ride.isDriver &&
      ride.rideStatus !== "cancelled" &&
      ride.myRequestStatus === "accepted",
  );
}

export function canStudentOfferRide(input: OfferEligibilityInput): boolean {
  return (
    input.outingOpenNotEnded &&
    !input.alreadyHasOfferedRide &&
    !input.alreadyAcceptedPassenger
  );
}

/**
 * Hero "Offer a ride" appears only when the selected filter currently has
 * one or more rides; empty-state "Offer a ride" appears only when zero rides match.
 */
export function getOfferButtonPlacement(input: OfferButtonPlacementInput): {
  canOfferRide: boolean;
  showHeroOfferButton: boolean;
  showEmptyOfferButton: boolean;
} {
  const canOfferRide = canStudentOfferRide(input);
  if (!canOfferRide || input.isLoading) {
    return {
      canOfferRide,
      showHeroOfferButton: false,
      showEmptyOfferButton: false,
    };
  }

  return {
    canOfferRide: true,
    showHeroOfferButton: input.filteredRidesCount > 0,
    showEmptyOfferButton: input.filteredRidesCount === 0,
  };
}

export function getEmptyFilterHeading(statusFilter: RideFilterValue): string {
  return statusFilter === "all"
    ? "No rides offered yet"
    : `No ${statusFilter} rides for this outing`;
}

export interface RideActionPermissionsInput {
  rideStatus: RideStatus;
  isDriver: boolean;
  isFutureDeparture: boolean;
  outingOpenFuture: boolean;
  myRequestStatus: RideRequestStatus | null;
}

export interface RideActionPermissions {
  canEditRide: boolean;
  canCloseRide: boolean;
  canCancelRide: boolean;
  canRequestSeat: boolean;
  canCancelOwnRequest: boolean;
  canShareContact: boolean;
}

export function getRideActionPermissions(
  input: RideActionPermissionsInput,
): RideActionPermissions {
  const isOpen = input.rideStatus === "open";
  const isCancelled = input.rideStatus === "cancelled";

  return {
    canEditRide:
      input.isDriver &&
      isOpen &&
      input.isFutureDeparture &&
      input.outingOpenFuture,
    canCloseRide: input.isDriver && isOpen && input.isFutureDeparture,
    canCancelRide: input.isDriver && !isCancelled && input.isFutureDeparture,
    canRequestSeat:
      !input.isDriver &&
      isOpen &&
      input.isFutureDeparture &&
      input.outingOpenFuture &&
      (input.myRequestStatus === null ||
        input.myRequestStatus === "rejected" ||
        input.myRequestStatus === "cancelled"),
    canCancelOwnRequest:
      !input.isDriver &&
      !isCancelled &&
      input.isFutureDeparture &&
      (input.myRequestStatus === "pending" ||
        input.myRequestStatus === "accepted"),
    canShareContact: !isCancelled && input.myRequestStatus === "accepted",
  };
}

export function getConfirmDismissLabel(
  confirmMode: "close" | "cancel",
  rideStatus: RideStatus,
): "Keep open" | "Keep closed" {
  if (confirmMode === "cancel" && rideStatus === "closed") {
    return "Keep closed";
  }
  return "Keep open";
}

export function getSeatsSummaryText(params: {
  rideStatus: RideStatus;
  acceptedPassengers: number;
  seatCapacity: number;
  availableSeats: number;
}): string {
  if (params.rideStatus === "cancelled") {
    return "Ride cancelled · no active seats";
  }
  if (params.rideStatus === "closed") {
    return `${params.acceptedPassengers} / ${params.seatCapacity} filled · Closed to new requests`;
  }
  return `${params.acceptedPassengers} / ${params.seatCapacity} filled · ${params.availableSeats} ${
    params.availableSeats === 1 ? "seat" : "seats"
  } left`;
}
