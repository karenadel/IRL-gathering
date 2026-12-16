-- F14: called by PATCH /api/profile/me after session authorization and input validation.
-- Nullable arguments mean "leave unchanged"; the API never accepts null profile fields.
CREATE PROCEDURE "irl_update_profile"(
  IN p_user_id integer,
  IN p_full_name text,
  IN p_gender text,
  IN p_contact text,
  IN p_academic_year integer
)
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE "User"
  SET "fullName" = COALESCE(p_full_name, "fullName"),
      "gender" = COALESCE(p_gender, "gender"),
      "contact" = COALESCE(p_contact, "contact")
  WHERE "userId" = p_user_id;

  IF p_academic_year IS NOT NULL THEN
    -- Do not silently accept a student-only change for another account role.
    IF NOT EXISTS (
      SELECT 1 FROM "User" WHERE "userId" = p_user_id AND "role" = 'student'
    ) THEN
      RAISE EXCEPTION 'academicYear requires a student account';
    END IF;
    UPDATE "Student"
    SET "academicYear" = p_academic_year
    WHERE "userId" = p_user_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'student profile not found';
    END IF;
  END IF;
END;
$$;
