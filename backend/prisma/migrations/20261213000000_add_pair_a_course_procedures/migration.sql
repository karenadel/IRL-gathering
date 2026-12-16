-- F14 Pair A course procedures. Both are invoked by the application.

CREATE OR REPLACE PROCEDURE irl_set_saved_outing(
  p_student_id INTEGER,
  p_outing_id INTEGER,
  p_saved BOOLEAN
)
LANGUAGE plpgsql
AS $$
DECLARE
  outing_status VARCHAR(20);
BEGIN
  IF p_saved THEN
    SELECT "status"
    INTO outing_status
    FROM "Outing"
    WHERE "outingId" = p_outing_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'IRLG_OUTING_NOT_FOUND';
    END IF;

    IF outing_status = 'cancelled' THEN
      RAISE EXCEPTION 'IRLG_SAVED_OUTING_STATE_CONFLICT';
    END IF;

    INSERT INTO "SavedOuting" (
      "studentId",
      "outingId",
      "savedAt",
      "reminderEnabled"
    )
    VALUES (p_student_id, p_outing_id, CURRENT_TIMESTAMP, false)
    ON CONFLICT ("studentId", "outingId") DO NOTHING;
  ELSE
    DELETE FROM "SavedOuting"
    WHERE "studentId" = p_student_id
      AND "outingId" = p_outing_id;
  END IF;
END;
$$;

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
  participation_status VARCHAR(20);
  accepted_count INTEGER;
BEGIN
  SELECT "hostStudentId", "status", "startAt", "capacity"
  INTO outing_host_id, outing_status, outing_start_at, outing_capacity
  FROM "Outing"
  WHERE "outingId" = p_outing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'IRLG_OUTING_NOT_FOUND';
  END IF;

  IF outing_host_id <> p_host_student_id THEN
    RAISE EXCEPTION 'IRLG_OUTING_FORBIDDEN';
  END IF;

  IF outing_status <> 'open' THEN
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
