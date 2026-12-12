-- Two simple, app-called procedures on B-owned quest management. Complex
-- multi-table procedures remain profile update and quest completion.
CREATE PROCEDURE "irl_create_badge"(
  IN p_admin_id integer,
  IN p_name text,
  IN p_description text,
  IN p_image_url text,
  INOUT p_badge_id integer
)
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "Badge" ("createdByAdminId", "badgeName", "description", "badgeImageUrl")
  VALUES (p_admin_id, p_name, p_description, p_image_url)
  RETURNING "badgeId" INTO p_badge_id;
END;
$$;

CREATE PROCEDURE "irl_set_quest_enabled"(
  IN p_quest_id integer,
  IN p_enabled boolean,
  INOUT p_found boolean
)
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE "Quest"
  SET "isEnabled" = p_enabled
  WHERE "questId" = p_quest_id;
  p_found := FOUND;
END;
$$;
