ALTER TABLE "Outing"
  ADD COLUMN "removedByUserId" INTEGER,
  ADD COLUMN "removedAt" TIMESTAMPTZ(6),
  ADD COLUMN "removalReason" TEXT;

ALTER TABLE "Outing"
  ADD CONSTRAINT "Outing_removedByUserId_fkey"
  FOREIGN KEY ("removedByUserId") REFERENCES "User"("userId")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Outing"
  ADD CONSTRAINT "Outing_removal_metadata_check"
  CHECK (
    (
      "removedByUserId" IS NULL
      AND "removedAt" IS NULL
      AND "removalReason" IS NULL
    )
    OR
    (
      "removedByUserId" IS NOT NULL
      AND "removedAt" IS NOT NULL
      AND "removalReason" IS NOT NULL
      AND char_length(btrim("removalReason")) BETWEEN 1 AND 2000
    )
  );

CREATE INDEX "Outing_removedByUserId_idx" ON "Outing"("removedByUserId");
CREATE INDEX "Outing_removedAt_idx" ON "Outing"("removedAt");

-- Keep capacity approval atomic with moderator removal. The procedure locks
-- the outing row and refuses to accept a pending request after removal.
CREATE OR REPLACE PROCEDURE irl_approve_participation(
  p_host_student_id INTEGER,
  p_outing_id INTEGER,
  p_student_id INTEGER
)
LANGUAGE plpgsql
AS $$
DECLARE
  outing_host_id INTEGER;
  outing_status VARCHAR(20);
  outing_start_at TIMESTAMPTZ;
  outing_capacity INTEGER;
  outing_removed_at TIMESTAMPTZ;
  participation_status VARCHAR(20);
  accepted_count INTEGER;
BEGIN
  SELECT "hostStudentId", "status", "startAt", "capacity", "removedAt"
  INTO outing_host_id, outing_status, outing_start_at, outing_capacity, outing_removed_at
  FROM "Outing"
  WHERE "outingId" = p_outing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'IRLG_OUTING_NOT_FOUND';
  END IF;

  IF outing_host_id <> p_host_student_id THEN
    RAISE EXCEPTION 'IRLG_OUTING_FORBIDDEN';
  END IF;

  IF outing_status <> 'open' OR outing_removed_at IS NOT NULL THEN
    RAISE EXCEPTION 'IRLG_OUTING_STATE_CONFLICT';
  END IF;

  IF outing_start_at <= CURRENT_TIMESTAMP THEN
    RAISE EXCEPTION 'IRLG_OUTING_TIME_CONFLICT';
  END IF;

  SELECT "joinStatus"
  INTO participation_status
  FROM "Participation"
  WHERE "studentId" = p_student_id
    AND "outingId" = p_outing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'IRLG_PARTICIPATION_NOT_FOUND';
  END IF;

  IF participation_status <> 'pending' THEN
    RAISE EXCEPTION 'IRLG_PARTICIPATION_STATE_CONFLICT';
  END IF;

  SELECT COUNT(*)
  INTO accepted_count
  FROM "Participation"
  WHERE "outingId" = p_outing_id
    AND "joinStatus" = 'accepted';

  IF accepted_count >= outing_capacity THEN
    RAISE EXCEPTION 'IRLG_OUTING_CAPACITY_CONFLICT';
  END IF;

  UPDATE "Participation"
  SET "joinStatus" = 'accepted'
  WHERE "studentId" = p_student_id
    AND "outingId" = p_outing_id
    AND "joinStatus" = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'IRLG_PARTICIPATION_STATE_CONFLICT';
  END IF;
END;
$$;
