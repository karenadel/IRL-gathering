import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { prisma } = require("../dist/src/config/prisma.js");
const { app } = require("../dist/src/app.js");
const { openApiDocument } = require("../dist/src/openapi.js");

test("organizers see only their announcement moderation events, not own deletes or reporter details", async () => {
  const original = {
    session: prisma.session.findUnique,
    reports: prisma.report.findMany,
    announcements: prisma.announcement.findMany,
  };
  const when = new Date("2026-12-18T11:00:00Z");
  let reportWhere;
  let announcementWhere;
  prisma.session.findUnique = async () => ({
    sessionId: 1, expiresAt: new Date(Date.now() + 60_000), revokedAt: null,
    user: {
      userId: 31, role: "organizer", accountState: "active", deletedAt: null,
      emailVerifiedAt: when, receivedStaffInvitations: [],
    },
  });
  prisma.report.findMany = async ({ where }) => {
    reportWhere = where;
    return [{
      reportId: 4, decidedAt: when, decisionType: "resolved",
      targetAnnouncementId: 8, targetAnnouncement: { title: "Campus offer" },
      reason: "PRIVATE REPORT", submittedByStudentId: 99,
    }];
  };
  prisma.announcement.findMany = async ({ where }) => {
    announcementWhere = where;
    return [{ announcementId: 8, title: "Campus offer", deletedAt: new Date(when.getTime() + 1000) }];
  };
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const url = `http://127.0.0.1:${server.address().port}/api/notifications/organizer`;
    const response = await fetch(url, { headers: { cookie: "irlg_session=fake" } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const body = await response.json();
    assert.deepEqual(body.events.map((event) => event.kind), ["announcement_removed", "announcement_report_decided"]);
    assert.equal(body.events[1].decision, "resolved");
    assert.equal(JSON.stringify(body).includes("PRIVATE REPORT"), false);
    assert.equal(reportWhere.targetAnnouncement.createdByOrganizerId, 31);
    assert.equal(announcementWhere.createdByOrganizerId, 31);
    assert.deepEqual(announcementWhere.deletedByUserId, { not: 31 });

    prisma.session.findUnique = async () => ({
      sessionId: 2, expiresAt: new Date(Date.now() + 60_000), revokedAt: null,
      user: { userId: 32, role: "student", accountState: "active", deletedAt: null, emailVerifiedAt: when, receivedStaffInvitations: [] },
    });
    const forbidden = await fetch(url, { headers: { cookie: "irlg_session=fake" } });
    assert.equal(forbidden.status, 403);
    const guest = await fetch(url);
    assert.equal(guest.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    prisma.session.findUnique = original.session;
    prisma.report.findMany = original.reports;
    prisma.announcement.findMany = original.announcements;
  }
});

test("rejected applicants see only their own decision; approved moderators also see student venue creations", async () => {
  const original = {
    session: prisma.session.findUnique,
    moderator: prisma.moderator.findUnique,
    venue: prisma.venue.findMany,
  };
  const when = new Date("2026-12-18T11:00:00Z");
  let approved = false;
  let venueCalls = 0;
  prisma.session.findUnique = async () => ({
    sessionId: 3, expiresAt: new Date(Date.now() + 60_000), revokedAt: null,
    user: {
      userId: 42, role: "moderator", accountState: "active", deletedAt: null,
      emailVerifiedAt: when, receivedStaffInvitations: [],
      moderator: { approvalStatus: approved ? "approved" : "rejected" },
    },
  });
  prisma.moderator.findUnique = async ({ where }) => {
    assert.equal(where.userId, 42);
    return { approvalStatus: approved ? "approved" : "rejected", decidedAt: when };
  };
  prisma.venue.findMany = async ({ where }) => {
    venueCalls++;
    assert.deepEqual(where.createdByStudentId, { not: null });
    return [{ venueId: 7, venueName: "Student venue", createdAt: new Date(when.getTime() + 1000) }];
  };
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise((resolve) => server.once("listening", resolve));
    const url = `http://127.0.0.1:${server.address().port}/api/notifications/moderator`;
    const headers = { cookie: "irlg_session=fake" };
    const rejected = await fetch(url, { headers });
    assert.equal(rejected.status, 200);
    assert.deepEqual((await rejected.json()).events.map((event) => event.kind), ["moderator_application_decided"]);
    assert.equal(venueCalls, 0);

    approved = true;
    const active = await fetch(url, { headers });
    assert.equal(active.status, 200);
    const events = (await active.json()).events;
    assert.deepEqual(events.map((event) => event.kind), ["student_venue_created", "moderator_application_decided"]);
    assert.equal(events[1].decision, "approved");
    assert.equal(venueCalls, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    prisma.session.findUnique = original.session;
    prisma.moderator.findUnique = original.moderator;
    prisma.venue.findMany = original.venue;
  }
});

test("Swagger describes both role-scoped notification feeds", () => {
  assert.ok(openApiDocument.paths["/api/notifications/organizer"].get);
  assert.ok(openApiDocument.paths["/api/notifications/moderator"].get);
});

test("the student source batch is private, uncached and accepts verified students only", async () => {
  const sources = require("../dist/src/features/notifications/student-sources.service.js");
  const originalSession = prisma.session.findUnique;
  const originalSources = sources.studentNotificationSources;
  let role = "student", verified = true, calls = 0;
  prisma.session.findUnique = async () => ({
    sessionId: 1, expiresAt: new Date(Date.now() + 60_000), revokedAt: null,
    user: { userId: 42, role, accountState: "active", deletedAt: null, emailVerifiedAt: verified ? new Date() : null },
  });
  sources.studentNotificationSources = async auth => {
    calls++;
    assert.equal(auth.user.userId, 42);
    return { invitations: { status: "fulfilled", value: [] } };
  };
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise(resolve => server.once("listening", resolve));
    const url = `http://127.0.0.1:${server.address().port}/api/notifications/student-sources`;
    const headers = { cookie: "irlg_session=fake" };
    const result = await fetch(url, { headers });
    assert.equal(result.status, 200);
    assert.equal(result.headers.get("cache-control"), "no-store");
    for (role of ["moderator", "administrator", "organizer"]) assert.equal((await fetch(url, { headers })).status, 403);
    role = "student"; verified = false;
    assert.equal((await fetch(url, { headers })).status, 403);
    assert.equal((await fetch(url)).status, 401);
    assert.equal(calls, 1);
  } finally {
    await new Promise(resolve => server.close(resolve));
    prisma.session.findUnique = originalSession;
    sources.studentNotificationSources = originalSources;
  }
});
