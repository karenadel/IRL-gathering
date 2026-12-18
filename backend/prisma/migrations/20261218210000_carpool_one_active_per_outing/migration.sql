-- Allow a driver to offer a replacement ride after cancelling a previous one,
-- while enforcing at most one active (open or closed) ride per driver and outing.
DROP INDEX IF EXISTS "CarpoolRide_driverStudentId_outingId_key";

CREATE UNIQUE INDEX "CarpoolRide_one_active_per_driver_outing"
  ON "CarpoolRide" ("driverStudentId", "outingId")
  WHERE "rideStatus" IN ('open', 'closed');
