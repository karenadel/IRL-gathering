-- Keep the account and its historical foreign keys; do not reuse "deactivated"
-- as the deletion marker because sanction revocation can recalculate that state.
ALTER TABLE "User"
  ADD COLUMN "deletedAt" TIMESTAMPTZ(6),
  ADD COLUMN "deletedByAdminId" INTEGER;

CREATE INDEX "User_deletedByAdminId_idx" ON "User"("deletedByAdminId");

ALTER TABLE "User"
  ADD CONSTRAINT "User_deletedByAdminId_fkey"
  FOREIGN KEY ("deletedByAdminId") REFERENCES "Administrator"("userId")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- A deletion must identify its administrator and stay deactivated. Existing
-- deactivated (but not deleted) accounts retain their existing semantics.
ALTER TABLE "User"
  ADD CONSTRAINT "User_deletion_audit_check"
  CHECK (
    ("deletedAt" IS NULL AND "deletedByAdminId" IS NULL)
    OR ("deletedAt" IS NOT NULL AND "deletedByAdminId" IS NOT NULL AND "accountState" = 'deactivated')
  );
