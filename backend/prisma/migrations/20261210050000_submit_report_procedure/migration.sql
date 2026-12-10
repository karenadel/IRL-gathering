-- App-called report submission procedure. The Report table's CHECK ensures
-- exactly one target; the API checks visibility/roles before calling this.
CREATE PROCEDURE "irl_submit_report"(
  IN p_student_id integer,
  IN p_user_id integer,
  IN p_outing_id integer,
  IN p_announcement_id integer,
  IN p_severity text,
  IN p_reason text,
  INOUT p_report_id integer,
  INOUT p_submitted_at timestamptz
)
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO "Report" (
    "submittedByStudentId", "targetUserId", "targetOutingId",
    "targetAnnouncementId", "severity", "reason"
  )
  VALUES (
    p_student_id, p_user_id, p_outing_id, p_announcement_id,
    p_severity, p_reason
  )
  RETURNING "reportId", "submittedAt" INTO p_report_id, p_submitted_at;
END;
$$;
