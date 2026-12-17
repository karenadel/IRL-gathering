import assert from "node:assert/strict";
import test from "node:test";
import "dotenv/config";

const {
  announcementBrowseFilters,
  announcementCreatePayload,
  announcementImageUrlFrom,
  announcementIdFrom,
  announcementStateFrom,
  announcementUpdatePayload,
} = await import(
  "../dist/src/features/announcements/announcement.validation.js"
);
const { openApiDocument } = await import("../dist/src/openapi.js");
const { validAnnouncementImage } = await import("../dist/src/features/announcements/announcement-image.service.js");

test("cover URL validation, preservation and removal", () => {
  assert.equal(announcementImageUrlFrom(undefined), null);
  assert.equal(announcementImageUrlFrom(null), null);
  assert.equal(announcementImageUrlFrom(" https://example.com/cover.png "), "https://example.com/cover.png");
  for (const value of ["", "http://example.com/a", "javascript:alert(1)", "https://user:secret@example.com/a", 42]) {
    assert.throws(() => announcementImageUrlFrom(value));
  }
  const dates = { publishStartAt: new Date("2026-12-01"), publishEndAt: new Date("2026-12-02") };
  assert.equal("imageUrl" in announcementUpdatePayload({ title: "Updated" }, dates), false);
  assert.equal(announcementUpdatePayload({ imageUrl: null }, dates).imageUrl, null);
  assert.equal(announcementUpdatePayload({ imageUrl: "https://example.com/a.png" }, dates).imageUrl, "https://example.com/a.png");
});

test("cover uploads require matching supported image signatures", () => {
  const png = Buffer.from([137,80,78,71,13,10,26,10]);
  assert.equal(validAnnouncementImage({ mimetype: "image/png", buffer: png }), true);
  assert.equal(validAnnouncementImage({ mimetype: "image/jpeg", buffer: png }), false);
  assert.equal(validAnnouncementImage({ mimetype: "image/png", buffer: Buffer.from("fake image") }), false);
  assert.equal(validAnnouncementImage({ mimetype: "image/svg+xml", buffer: Buffer.from("<svg/>") }), false);
  assert.equal(validAnnouncementImage({ mimetype: "image/jpeg", buffer: Buffer.from([255,216,255]) }), true);
  assert.equal(validAnnouncementImage({ mimetype: "image/webp", buffer: Buffer.from("RIFF0000WEBP") }), true);
});

test("announcement create input parses valid publication dates", () => {
  const payload = announcementCreatePayload({
    title: "Career fair",
    description: "Meet employers",
    category: "event",
    publishStartAt: "2026-12-01T09:00:00.000Z",
    publishEndAt: "2026-12-02T09:00:00.000Z",
  });
  assert.equal(payload.title, "Career fair");
  assert.equal(payload.publishStartAt.toISOString(), "2026-12-01T09:00:00.000Z");
  assert.equal(payload.locationOrLink, null);
});

test("announcement dates must form a forward publication window", () => {
  assert.throws(() =>
    announcementCreatePayload({
      title: "Career fair",
      description: "Meet employers",
      category: "event",
      publishStartAt: "December 1, 2026",
      publishEndAt: "2026-12-02T09:00:00.000Z",
    }),
  );
  assert.throws(() =>
    announcementCreatePayload({
      title: "Career fair",
      description: "Meet employers",
      category: "event",
      publishStartAt: "2026-12-02T09:00:00.000Z",
      publishEndAt: "2026-12-01T09:00:00.000Z",
    }),
  );
  assert.throws(() =>
    announcementUpdatePayload(
      { publishEndAt: "2026-11-30T09:00:00.000Z" },
      {
        publishStartAt: new Date("2026-12-01T09:00:00.000Z"),
        publishEndAt: new Date("2026-12-02T09:00:00.000Z"),
      },
    ),
  );
});

test("announcement input rejects unknown fields and empty updates", () => {
  assert.throws(() =>
    announcementUpdatePayload(
      { lifecycleState: "published" },
      {
        publishStartAt: new Date("2026-12-01T09:00:00.000Z"),
        publishEndAt: new Date("2026-12-02T09:00:00.000Z"),
      },
    ),
  );
  assert.throws(() =>
    announcementUpdatePayload(
      {},
      {
        publishStartAt: new Date("2026-12-01T09:00:00.000Z"),
        publishEndAt: new Date("2026-12-02T09:00:00.000Z"),
      },
    ),
  );
});

test("announcement IDs and state filters are constrained", () => {
  assert.equal(announcementIdFrom("42"), 42);
  assert.throws(() => announcementIdFrom("0"));
  assert.throws(() => announcementIdFrom(["1"]));
  assert.equal(announcementStateFrom("withdrawn"), "withdrawn");
  assert.throws(() => announcementStateFrom("removed"));
});

test("student announcement browse filters are trimmed and constrained", () => {
  assert.deepEqual(
    announcementBrowseFilters({
      search: "  careers ",
      category: " event ",
      organizationId: "12",
    }),
    {
      search: "careers",
      category: "event",
      organizationId: 12,
    },
  );
  assert.throws(() => announcementBrowseFilters({ search: ["careers"] }));
  assert.throws(() => announcementBrowseFilters({ organizationId: "0" }));
});

test("Swagger exposes organizer and saved announcement endpoints", () => {
  const expected = [
    "/api/organizer/announcements/statistics",
    "/api/organizer/announcements/image",
    "/api/organizer/announcements",
    "/api/organizer/announcements/{id}",
    "/api/organizer/announcements/{id}/publish",
    "/api/organizer/announcements/{id}/close",
    "/api/organizer/announcements/{id}/withdraw",
    "/api/announcements",
    "/api/announcements/{id}",
    "/api/announcements/saved",
    "/api/announcements/{id}/save",
  ];
  for (const path of expected) {
    assert.ok(openApiDocument.paths[path], `${path} should be documented`);
  }
});

test("announcement and organization update routes are mounted and protected", async () => {
  const { app } = await import("../dist/src/app.js");
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    const port = server.address().port;
    const announcements = await fetch(
      `http://127.0.0.1:${port}/api/organizer/announcements`,
    );
    assert.equal(announcements.status, 401);

    const saved = await fetch(
      `http://127.0.0.1:${port}/api/announcements/saved`,
    );
    assert.equal(saved.status, 401);

    const organization = await fetch(
      `http://127.0.0.1:${port}/api/organizations/me`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: "Updated" }),
      },
    );
    assert.equal(organization.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
