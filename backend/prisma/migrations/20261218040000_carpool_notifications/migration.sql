-- Timestamp carpool ride offers and passenger departures so participants and
-- drivers can receive notification feed events for them.
ALTER TABLE "CarpoolRide"
  ADD COLUMN "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "CarpoolRequest"
  ADD COLUMN "leftAt" TIMESTAMPTZ(6);
