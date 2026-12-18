import assert from "node:assert/strict";
import test from "node:test";
import { toWorkspaceNotification } from "../src/features/notifications/event-feed.api.ts";
import { notificationExpired, notificationKey } from "../src/features/notifications/notification-read.ts";

test("organizer events retain stable read IDs and link to announcements", () => {
  for (const [kind, decision, label] of [
    ["announcement_report_decided", "resolved", "Resolved"],
    ["announcement_report_decided", "dismissed", "Dismissed"],
    ["announcement_removed", undefined, "Announcement removed"],
  ]) {
    const event = {
      id: kind === "announcement_removed" ? "announcement:8:removed" : "announcement-report:4:decided",
      kind, title: "Campus offer", occurredAt: "2026-12-18T11:00:00.000Z",
      href: "/organizer/announcements", decision,
    };
    const item = toWorkspaceNotification(event);
    assert.equal(item.id, event.id);
    assert.equal(item.href, event.href);
    assert.equal(item.date, event.occurredAt);
    assert.ok(`${item.title} ${item.detail}`.includes(label));
    assert.equal(notificationKey(item.id), item.id);
    assert.equal(notificationExpired(Date.now() - 5 * 60_000, Date.now()), true);
  }
});

test("moderator venue creation is not described as an approval request", () => {
  const venue = toWorkspaceNotification({
    id: "student-venue:7:created", kind: "student_venue_created",
    title: "Student venue", occurredAt: "2026-12-18T11:00:00.000Z", href: "/moderator/venues",
  });
  assert.equal(venue.title, "Student venue added");
  assert.equal(venue.detail, "Student venue");
  assert.equal(venue.href, "/moderator/venues");
});

test("moderator decisions link to the appropriate signed-in page", () => {
  for (const [decision, href] of [
    ["approved", "/moderator/overview"],
    ["rejected", "/moderator-rejected"],
  ]) {
    const item = toWorkspaceNotification({
      id: "moderator-application:42:decided", kind: "moderator_application_decided",
      title: "Moderator application", occurredAt: "2026-12-18T11:00:00.000Z",
      decision, href,
    });
    assert.equal(item.href, href);
    assert.ok(item.detail.includes(decision === "approved" ? "approved" : "not approved"));
  }
});
