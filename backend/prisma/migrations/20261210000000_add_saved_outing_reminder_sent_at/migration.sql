ALTER TABLE "SavedOuting"
ADD COLUMN "reminderSentAt" TIMESTAMPTZ(6);

CREATE INDEX "SavedOuting_reminderEnabled_reminderSentAt_idx"
ON "SavedOuting"("reminderEnabled", "reminderSentAt");
