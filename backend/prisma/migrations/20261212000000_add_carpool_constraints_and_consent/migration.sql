ALTER TABLE "CarpoolRequest"
ADD COLUMN "passengerContactConsent" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "driverContactConsent" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX "CarpoolRide_driverStudentId_outingId_key"
ON "CarpoolRide"("driverStudentId", "outingId");
