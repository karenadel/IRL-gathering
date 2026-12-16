-- Keep the latest manual pause reason for administrator audit. Sanctions have
-- their own reason/history and must not overwrite these columns.
ALTER TABLE "User"
  ADD COLUMN "deactivationReason" varchar(1000),
  ADD COLUMN "deactivatedAt" timestamptz(6),
  ADD COLUMN "deactivatedByAdminId" integer;
