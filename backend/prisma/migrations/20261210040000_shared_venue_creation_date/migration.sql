-- Venue.createdAt now records creation by either a student or an admin.
-- Existing admin-created venues may have no trustworthy original timestamp:
-- leave their nulls alone instead of inventing an historical date.
ALTER TABLE "Venue" DROP CONSTRAINT "Venue_student_creation_timestamp_check";

-- Preserve the already enforced student-side rule. New admin creations are
-- stamped by the service; legacy admin rows are allowed to remain null.
ALTER TABLE "Venue" ADD CONSTRAINT "Venue_student_creation_timestamp_check"
  CHECK ("createdByStudentId" IS NULL OR "createdAt" IS NOT NULL);
