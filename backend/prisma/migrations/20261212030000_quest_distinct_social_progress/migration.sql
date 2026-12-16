-- A student may post several Memories for one outing or repeat comments on
-- one Memory. Only distinct outings / Memories count toward social quests.
-- Keep this a new migration: the previous procedure replacement was already
-- applied to the isolated test database.
CREATE OR REPLACE PROCEDURE "irl_complete_quest"(
  IN p_student_id integer,
  IN p_quest_id integer,
  INOUT p_completed_at timestamptz,
  INOUT p_reward_points integer,
  INOUT p_badge_id integer
)
LANGUAGE plpgsql AS $$
DECLARE
  v_type text;
  v_target integer;
  v_reward integer;
  v_badge integer;
  v_start timestamptz;
  v_end timestamptz;
  v_enabled boolean;
  v_progress integer;
BEGIN
  SELECT "questType", "targetValue", "rewardPoints", "badgeId", "startAt", "endAt", "isEnabled"
  INTO v_type, v_target, v_reward, v_badge, v_start, v_end, v_enabled
  FROM "Quest"
  WHERE "questId" = p_quest_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'QUEST_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF NOT v_enabled OR now() < v_start OR now() > v_end THEN
    RAISE EXCEPTION 'QUEST_INACTIVE' USING ERRCODE = 'P0001';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM "Student" s
    JOIN "User" u ON u."userId" = s."userId"
    WHERE s."userId" = p_student_id
      AND u."role" = 'student'
      AND u."accountState" = 'active'
      AND u."deletedAt" IS NULL
  ) THEN
    RAISE EXCEPTION 'STUDENT_NOT_ELIGIBLE' USING ERRCODE = 'P0001';
  END IF;

  IF EXISTS (
    SELECT 1 FROM "QuestCompletion"
    WHERE "studentId" = p_student_id AND "questId" = p_quest_id
  ) THEN
    RAISE EXCEPTION 'QUEST_ALREADY_COMPLETED' USING ERRCODE = 'P0001';
  END IF;

  IF v_type = 'outings_attended' THEN
    SELECT count(*)::integer INTO v_progress
    FROM "Participation" p
    JOIN "Outing" o ON o."outingId" = p."outingId"
    WHERE p."studentId" = p_student_id
      AND p."joinStatus" = 'accepted'
      AND p."attendanceStatus" = 'attended'
      AND o."status" = 'completed'
      AND o."endAt" BETWEEN v_start AND v_end;
  ELSIF v_type = 'outings_hosted' THEN
    SELECT count(*)::integer INTO v_progress
    FROM "Outing"
    WHERE "hostStudentId" = p_student_id
      AND "status" = 'completed'
      AND "endAt" BETWEEN v_start AND v_end;
  ELSIF v_type = 'reviews_written' THEN
    SELECT count(*)::integer INTO v_progress
    FROM "Review"
    WHERE "studentId" = p_student_id
      AND "createdAt" BETWEEN v_start AND v_end;
  ELSIF v_type = 'memories_shared' THEN
    SELECT count(DISTINCT "outingId")::integer INTO v_progress
    FROM "Memory"
    WHERE "studentId" = p_student_id
      AND "createdAt" BETWEEN v_start AND v_end;
  ELSIF v_type = 'comments_written' THEN
    SELECT count(DISTINCT "memoryId")::integer INTO v_progress
    FROM "MemoryComment"
    WHERE "studentId" = p_student_id
      AND "createdAt" BETWEEN v_start AND v_end;
  ELSIF v_type = 'interests_explored' THEN
    SELECT count(DISTINCT o."interestId")::integer INTO v_progress
    FROM "Participation" p
    JOIN "Outing" o ON o."outingId" = p."outingId"
    WHERE p."studentId" = p_student_id
      AND p."joinStatus" = 'accepted'
      AND p."attendanceStatus" = 'attended'
      AND o."status" = 'completed'
      AND o."endAt" BETWEEN v_start AND v_end;
  ELSE
    RAISE EXCEPTION 'QUEST_TYPE_UNSUPPORTED' USING ERRCODE = 'P0001';
  END IF;

  IF v_progress < v_target THEN
    RAISE EXCEPTION 'QUEST_PROGRESS_INCOMPLETE' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO "QuestCompletion" ("studentId", "questId")
  VALUES (p_student_id, p_quest_id)
  RETURNING "completedAt" INTO p_completed_at;

  p_reward_points := v_reward;
  p_badge_id := v_badge;
END;
$$;
