-- The initial foundation was already applied to the configured Neon target.
-- Do not rewrite an applied migration: forward-correct the relationship
-- timestamp and subtype concurrency rule in a replayable migration instead.

ALTER TABLE "Venue" ALTER COLUMN "createdAt" DROP DEFAULT;
ALTER TABLE "Venue" ALTER COLUMN "createdAt" DROP NOT NULL;
UPDATE "Venue" SET "createdAt" = NULL WHERE "createdByStudentId" IS NULL;
ALTER TABLE "Venue" ADD CONSTRAINT "Venue_student_creation_timestamp_check"
  CHECK (("createdByStudentId" IS NULL) = ("createdAt" IS NULL));

-- Deferred checks serialize on the same User row so concurrent subtype
-- inserts/deletes for one account cannot each observe a different valid state.
-- A changed subtype FK must check BOTH the old and new account at commit.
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

  IF subtype_count <> 1 THEN
    RAISE EXCEPTION 'user % must have exactly one role subtype row (found %)', target_id, subtype_count
      USING ERRCODE = '23514', CONSTRAINT = 'User_role_subtype_check';
  END IF;

  IF NOT (
    (account_role = 'student' AND EXISTS (SELECT 1 FROM "Student" WHERE "userId" = target_id))
    OR (account_role = 'organizer' AND EXISTS (SELECT 1 FROM "Organizer" WHERE "userId" = target_id))
    OR (account_role = 'moderator' AND EXISTS (SELECT 1 FROM "Moderator" WHERE "userId" = target_id))
    OR (account_role = 'administrator' AND EXISTS (SELECT 1 FROM "Administrator" WHERE "userId" = target_id))
  ) THEN
    RAISE EXCEPTION 'user % role % does not match its subtype row', target_id, account_role
      USING ERRCODE = '23514', CONSTRAINT = 'User_role_subtype_check';
  END IF;

END;
$$;

CREATE OR REPLACE FUNCTION "irl_check_user_subtype"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM "irl_assert_user_subtype"(OLD."userId");
  ELSIF TG_OP = 'UPDATE' THEN
    -- Updating subtype userId is unusual, but must not strand the old User.
    IF OLD."userId" <> NEW."userId" THEN
      IF OLD."userId" < NEW."userId" THEN
        PERFORM "irl_assert_user_subtype"(OLD."userId");
        PERFORM "irl_assert_user_subtype"(NEW."userId");
      ELSE
        PERFORM "irl_assert_user_subtype"(NEW."userId");
        PERFORM "irl_assert_user_subtype"(OLD."userId");
      END IF;
    ELSE
      PERFORM "irl_assert_user_subtype"(NEW."userId");
    END IF;
  ELSE
    PERFORM "irl_assert_user_subtype"(NEW."userId");
  END IF;
  RETURN NULL;
END;
$$;
