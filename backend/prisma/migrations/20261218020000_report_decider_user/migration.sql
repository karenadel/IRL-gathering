-- Administrators can now record moderation decisions. Deciders are either
-- moderators or administrators, both identified by User.userId, so the FK
-- must reference "User" instead of the moderator-only table.
ALTER TABLE "Report" DROP CONSTRAINT "Report_decidedByModeratorId_fkey";

ALTER TABLE "Report"
  ADD CONSTRAINT "Report_decidedByModeratorId_fkey"
  FOREIGN KEY ("decidedByModeratorId") REFERENCES "User"("userId")
  ON DELETE RESTRICT ON UPDATE CASCADE;
