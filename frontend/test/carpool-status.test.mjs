import assert from "node:assert/strict";
import test from "node:test";
import {
  canStudentOfferRide,
  getConfirmDismissLabel,
  getEmptyFilterHeading,
  getOfferButtonPlacement,
  getRideActionPermissions,
  getSeatsSummaryText,
  hasAcceptedPassengerRide,
  hasActiveOfferedRide,
} from "../src/features/carpool/utils/carpoolStatus.ts";

test("hasActiveOfferedRide returns true only for open or closed offered rides", () => {
  assert.equal(hasActiveOfferedRide([]), false);
  assert.equal(
    hasActiveOfferedRide([{ isDriver: true, rideStatus: "cancelled" }]),
    false,
  );
  assert.equal(
    hasActiveOfferedRide([{ isDriver: false, rideStatus: "open" }]),
    false,
  );
  assert.equal(
    hasActiveOfferedRide([
      { isDriver: true, rideStatus: "cancelled" },
      { isDriver: true, rideStatus: "open" },
    ]),
    true,
  );
  assert.equal(
    hasActiveOfferedRide([{ isDriver: true, rideStatus: "closed" }]),
    true,
  );
});

test("hasAcceptedPassengerRide excludes cancelled rides", () => {
  assert.equal(
    hasAcceptedPassengerRide([
      { isDriver: false, rideStatus: "cancelled", myRequestStatus: "accepted" },
      { isDriver: false, rideStatus: "open", myRequestStatus: "rejected" },
    ]),
    false,
  );
  assert.equal(
    hasAcceptedPassengerRide([
      { isDriver: false, rideStatus: "closed", myRequestStatus: "accepted" },
    ]),
    true,
  );
});

test("cancelled offered ride keeps Offer a ride eligible across empty and populated filter views", () => {
  const onlyCancelledRides = [{ isDriver: true, rideStatus: "cancelled" }];
  const hasActive = hasActiveOfferedRide(onlyCancelledRides);
  assert.equal(hasActive, false);

  assert.deepEqual(
    getOfferButtonPlacement({
      outingOpenNotEnded: true,
      alreadyHasOfferedRide: hasActive,
      alreadyAcceptedPassenger: false,
      isLoading: false,
      filteredRidesCount: 1,
    }),
    {
      canOfferRide: true,
      showHeroOfferButton: true,
      showEmptyOfferButton: false,
    },
  );

  assert.deepEqual(
    getOfferButtonPlacement({
      outingOpenNotEnded: true,
      alreadyHasOfferedRide: hasActive,
      alreadyAcceptedPassenger: false,
      isLoading: false,
      filteredRidesCount: 0,
    }),
    {
      canOfferRide: true,
      showHeroOfferButton: false,
      showEmptyOfferButton: true,
    },
  );
});

test("canStudentOfferRide allows offering only when outing is open and user is neither offering nor accepted", () => {
  assert.equal(
    canStudentOfferRide({
      outingOpenNotEnded: true,
      alreadyHasOfferedRide: false,
      alreadyAcceptedPassenger: false,
    }),
    true,
  );
  assert.equal(
    canStudentOfferRide({
      outingOpenNotEnded: false,
      alreadyHasOfferedRide: false,
      alreadyAcceptedPassenger: false,
    }),
    false,
  );
  assert.equal(
    canStudentOfferRide({
      outingOpenNotEnded: true,
      alreadyHasOfferedRide: true,
      alreadyAcceptedPassenger: false,
    }),
    false,
  );
  assert.equal(
    canStudentOfferRide({
      outingOpenNotEnded: true,
      alreadyHasOfferedRide: false,
      alreadyAcceptedPassenger: true,
    }),
    false,
  );
});

test("getOfferButtonPlacement shows Offer a ride exclusively in hero or empty state, never both", () => {
  assert.deepEqual(
    getOfferButtonPlacement({
      outingOpenNotEnded: true,
      alreadyHasOfferedRide: false,
      alreadyAcceptedPassenger: false,
      isLoading: false,
      filteredRidesCount: 2,
    }),
    {
      canOfferRide: true,
      showHeroOfferButton: true,
      showEmptyOfferButton: false,
    },
  );

  assert.deepEqual(
    getOfferButtonPlacement({
      outingOpenNotEnded: true,
      alreadyHasOfferedRide: false,
      alreadyAcceptedPassenger: false,
      isLoading: false,
      filteredRidesCount: 0,
    }),
    {
      canOfferRide: true,
      showHeroOfferButton: false,
      showEmptyOfferButton: true,
    },
  );

  for (const ineligible of [
    {
      outingOpenNotEnded: true,
      alreadyHasOfferedRide: false,
      alreadyAcceptedPassenger: false,
      isLoading: true,
      filteredRidesCount: 0,
    },
    {
      outingOpenNotEnded: false,
      alreadyHasOfferedRide: false,
      alreadyAcceptedPassenger: false,
      isLoading: false,
      filteredRidesCount: 0,
    },
    {
      outingOpenNotEnded: true,
      alreadyHasOfferedRide: true,
      alreadyAcceptedPassenger: false,
      isLoading: false,
      filteredRidesCount: 1,
    },
    {
      outingOpenNotEnded: true,
      alreadyHasOfferedRide: false,
      alreadyAcceptedPassenger: true,
      isLoading: false,
      filteredRidesCount: 0,
    },
  ]) {
    const placement = getOfferButtonPlacement(ineligible);
    assert.equal(placement.showHeroOfferButton, false);
    assert.equal(placement.showEmptyOfferButton, false);
  }
});

test("getEmptyFilterHeading matches all filter states", () => {
  assert.equal(getEmptyFilterHeading("all"), "No rides offered yet");
  assert.equal(getEmptyFilterHeading("open"), "No open rides for this outing");
  assert.equal(getEmptyFilterHeading("closed"), "No closed rides for this outing");
  assert.equal(getEmptyFilterHeading("cancelled"), "No cancelled rides for this outing");
});

test("getRideActionPermissions enforces open, closed, cancelled, and timing rules for drivers", () => {
  assert.deepEqual(
    getRideActionPermissions({
      rideStatus: "open",
      isDriver: true,
      isFutureDeparture: true,
      outingOpenFuture: true,
      myRequestStatus: null,
    }),
    {
      canEditRide: true,
      canCloseRide: true,
      canCancelRide: true,
      canRequestSeat: false,
      canCancelOwnRequest: false,
      canShareContact: false,
    },
  );

  assert.deepEqual(
    getRideActionPermissions({
      rideStatus: "closed",
      isDriver: true,
      isFutureDeparture: true,
      outingOpenFuture: true,
      myRequestStatus: null,
    }),
    {
      canEditRide: false,
      canCloseRide: false,
      canCancelRide: true,
      canRequestSeat: false,
      canCancelOwnRequest: false,
      canShareContact: false,
    },
  );

  assert.deepEqual(
    getRideActionPermissions({
      rideStatus: "cancelled",
      isDriver: true,
      isFutureDeparture: true,
      outingOpenFuture: true,
      myRequestStatus: null,
    }),
    {
      canEditRide: false,
      canCloseRide: false,
      canCancelRide: false,
      canRequestSeat: false,
      canCancelOwnRequest: false,
      canShareContact: false,
    },
  );

  assert.deepEqual(
    getRideActionPermissions({
      rideStatus: "open",
      isDriver: true,
      isFutureDeparture: false,
      outingOpenFuture: true,
      myRequestStatus: null,
    }),
    {
      canEditRide: false,
      canCloseRide: false,
      canCancelRide: false,
      canRequestSeat: false,
      canCancelOwnRequest: false,
      canShareContact: false,
    },
  );
});

test("getRideActionPermissions enforces open, closed, cancelled, and request states for non-drivers", () => {
  for (const requestableStatus of [null, "rejected", "cancelled"]) {
    const perms = getRideActionPermissions({
      rideStatus: "open",
      isDriver: false,
      isFutureDeparture: true,
      outingOpenFuture: true,
      myRequestStatus: requestableStatus,
    });
    assert.equal(perms.canRequestSeat, true);
    assert.equal(perms.canCancelOwnRequest, false);
    assert.equal(perms.canShareContact, false);
  }

  assert.deepEqual(
    getRideActionPermissions({
      rideStatus: "open",
      isDriver: false,
      isFutureDeparture: true,
      outingOpenFuture: true,
      myRequestStatus: "pending",
    }),
    {
      canEditRide: false,
      canCloseRide: false,
      canCancelRide: false,
      canRequestSeat: false,
      canCancelOwnRequest: true,
      canShareContact: false,
    },
  );

  assert.deepEqual(
    getRideActionPermissions({
      rideStatus: "closed",
      isDriver: false,
      isFutureDeparture: true,
      outingOpenFuture: true,
      myRequestStatus: "accepted",
    }),
    {
      canEditRide: false,
      canCloseRide: false,
      canCancelRide: false,
      canRequestSeat: false,
      canCancelOwnRequest: true,
      canShareContact: true,
    },
  );

  assert.deepEqual(
    getRideActionPermissions({
      rideStatus: "closed",
      isDriver: false,
      isFutureDeparture: true,
      outingOpenFuture: true,
      myRequestStatus: null,
    }),
    {
      canEditRide: false,
      canCloseRide: false,
      canCancelRide: false,
      canRequestSeat: false,
      canCancelOwnRequest: false,
      canShareContact: false,
    },
  );

  for (const status of [null, "pending", "accepted", "rejected", "cancelled"]) {
    assert.deepEqual(
      getRideActionPermissions({
        rideStatus: "cancelled",
        isDriver: false,
        isFutureDeparture: true,
        outingOpenFuture: true,
        myRequestStatus: status,
      }),
      {
        canEditRide: false,
        canCloseRide: false,
        canCancelRide: false,
        canRequestSeat: false,
        canCancelOwnRequest: false,
        canShareContact: false,
      },
    );
  }
});

test("getConfirmDismissLabel matches ride status and action mode", () => {
  assert.equal(getConfirmDismissLabel("close", "open"), "Keep open");
  assert.equal(getConfirmDismissLabel("cancel", "open"), "Keep open");
  assert.equal(getConfirmDismissLabel("cancel", "closed"), "Keep closed");
});

test("getSeatsSummaryText formats open, closed, and cancelled rides accurately", () => {
  assert.equal(
    getSeatsSummaryText({
      rideStatus: "open",
      acceptedPassengers: 1,
      seatCapacity: 3,
      availableSeats: 2,
    }),
    "1 / 3 filled · 2 seats left",
  );
  assert.equal(
    getSeatsSummaryText({
      rideStatus: "open",
      acceptedPassengers: 2,
      seatCapacity: 3,
      availableSeats: 1,
    }),
    "2 / 3 filled · 1 seat left",
  );
  assert.equal(
    getSeatsSummaryText({
      rideStatus: "closed",
      acceptedPassengers: 1,
      seatCapacity: 3,
      availableSeats: 0,
    }),
    "1 / 3 filled · Closed to new requests",
  );
  assert.equal(
    getSeatsSummaryText({
      rideStatus: "cancelled",
      acceptedPassengers: 0,
      seatCapacity: 3,
      availableSeats: 0,
    }),
    "Ride cancelled · no active seats",
  );
});
