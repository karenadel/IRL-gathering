-- Keep new cancellation events distinct from older records with unknown times.
ALTER TABLE "Outing" ADD COLUMN "cancelledAt" TIMESTAMPTZ(6);
ALTER TABLE "CarpoolRequest" ADD COLUMN "rideCancelledAt" TIMESTAMPTZ(6);
CREATE INDEX "CarpoolRequest_studentId_rideCancelledAt_idx"
  ON "CarpoolRequest" ("studentId", "rideCancelledAt");
