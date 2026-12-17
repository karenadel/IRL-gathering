export const roles = ["student", "organizer", "moderator", "admin", "absolute-admin"];
const everyone = roles;
const staff = ["moderator", "admin", "absolute-admin"];
const admins = ["admin", "absolute-admin"];
const suite = (file, roles, kind = "integration", project = "backend") => ({ file, roles, kind, project });
export const suites = [
  suite("test-runner-unit.test.mjs", everyone, "unit"),
  suite("auth-unit.test.mjs", everyone, "unit"),
  suite("outings-unit.test.mjs", ["student"], "unit"),
  suite("student-workflows-unit.test.mjs", ["student"], "unit"),
  suite("announcement-unit.test.mjs", ["student", "organizer"], "unit"),
  suite("deletion-password.test.mjs", admins, "unit"),
  suite("otp-email-template.test.mjs", everyone, "unit"),
  suite("reminder-email-template.test.mjs", ["student"], "unit"),
  suite("notification-read.test.mjs", everyone, "unit", "frontend"),
  suite("outing-schedule.test.mjs", ["student"], "unit", "frontend"),
  suite("auth.test.mjs", everyone),
  suite("outings.test.mjs", ["student"]),
  suite("student-workflows.test.mjs", ["student"]),
  suite("catalog.test.mjs", ["student", ...admins]),
  suite("announcement.test.mjs", ["student", "organizer"]),
  suite("memories.test.mjs", ["student"]),
  suite("reviews.test.mjs", ["student"]),
  suite("quests.test.mjs", ["student", ...admins]),
  suite("moderation.test.mjs", ["student", "organizer", ...staff]),
  suite("moderation-queues.test.mjs", ["student", "organizer", ...staff]),
  suite("staff-invitations.test.mjs", everyone),
  suite("staff-signup.test.mjs", staff),
  suite("account-state.test.mjs", admins),
  suite("admin-reporting.test.mjs", admins),
  suite("absolute-admin.test.mjs", ["absolute-admin"]),
  suite("account-deletion-action.test.mjs", admins),
  suite("account-deletion-audit.test.mjs", admins),
  suite("account-deletion-privacy.test.mjs", [...admins, "student"]),
  suite("deleted-post-visibility.test.mjs", everyone),
];
