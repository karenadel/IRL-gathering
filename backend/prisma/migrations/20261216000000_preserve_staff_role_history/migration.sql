-- Staff promotion keeps old subtype rows because outings, organizations and
-- moderation decisions can still refer to them. Only the active User.role
-- grants access; the matching subtype must always exist.
CREATE OR REPLACE FUNCTION "irl_assert_user_subtype"(target_id integer) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  account_role text;
  subtype_count integer;
BEGIN
  SELECT "role" INTO account_role
  FROM "User" WHERE "userId" = target_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT
      (SELECT count(*) FROM "Student" WHERE "userId" = target_id)
    + (SELECT count(*) FROM "Organizer" WHERE "userId" = target_id)
    + (SELECT count(*) FROM "Moderator" WHERE "userId" = target_id)
    + (SELECT count(*) FROM "Administrator" WHERE "userId" = target_id)
    INTO subtype_count;

  IF NOT (
    (account_role = 'student' AND EXISTS (SELECT 1 FROM "Student" WHERE "userId" = target_id))
    OR (account_role = 'organizer' AND EXISTS (SELECT 1 FROM "Organizer" WHERE "userId" = target_id))
    OR (account_role = 'moderator' AND EXISTS (SELECT 1 FROM "Moderator" WHERE "userId" = target_id))
    OR (account_role = 'administrator' AND EXISTS (SELECT 1 FROM "Administrator" WHERE "userId" = target_id))
  ) THEN
    RAISE EXCEPTION 'user % role % does not match its subtype row', target_id, account_role
      USING ERRCODE = '23514', CONSTRAINT = 'User_role_subtype_check';
  END IF;

  -- Ordinary accounts are still exactly one subtype. Staff may also keep
  -- historical subtypes, but those rows never grant a second active role.
  IF account_role IN ('student', 'organizer') AND subtype_count <> 1 THEN
    RAISE EXCEPTION 'user % must have exactly one role subtype row (found %)', target_id, subtype_count
      USING ERRCODE = '23514', CONSTRAINT = 'User_role_subtype_check';
  END IF;
END;
$$;
