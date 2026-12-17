import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import bcrypt from "bcryptjs";
import "dotenv/config";

if (
  !process.env.TEST_DATABASE_URL ||
  process.env.TEST_DATABASE_URL === process.env.DATABASE_URL ||
  process.env.TEST_DATABASE_ISOLATED !== "yes"
) {
  throw new Error(
    "Announcement tests require a distinct TEST_DATABASE_URL and TEST_DATABASE_ISOLATED=yes",
  );
}

const databaseIdentity = (connectionString) => {
  const parsed = new URL(connectionString);
  return `${parsed.hostname.replace(/-pooler(?=\.)/, "")}${parsed.pathname}${parsed.searchParams.get("schema") ?? "public"}`;
};
if (
  databaseIdentity(process.env.TEST_DATABASE_URL) ===
  databaseIdentity(process.env.DATABASE_URL)
) {
  throw new Error(
    "TEST_DATABASE_URL must point to a different database, not just a pooled URL",
  );
}

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.AUTH_MAIL_TRANSPORT = "memory";

const { app } = await import("../dist/src/app.js");
const { prisma } = await import("../dist/src/config/prisma.js");

const run = Date.now().toString(36);
const password = "CorrectHorse!2345";
const createdUserIds = [];
let organizer;
let otherOrganizer;
let student;
let server;
let baseUrl;

async function createUser(role, suffix) {
  const passwordHash = await bcrypt.hash(password, 4);
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        fullName: `${role} ${suffix}`,
        email:
          role === "student"
            ? `${suffix}.${run}@eng-st.cu.edu.eg`
            : `${suffix}.${run}@irlg.test`,
        passwordHash,
        contact: "+201000000097",
        gender: "female",
        role,
        emailVerifiedAt: new Date(),
      },
    });
    if (role === "student") {
      await tx.student.create({
        data: {
          userId: created.userId,
          academicYear: 2,
          onboardingCompletedAt: new Date(),
        },
      });
    } else {
      await tx.organizer.create({ data: { userId: created.userId } });
      await tx.organization.create({
        data: {
          organizerId: created.userId,
          organizationName: `Organization ${suffix}`,
          organizationType: "club",
        },
      });
    }
    return created;
  });
  createdUserIds.push(user.userId);
  return user;
}

async function call(path, { method = "GET", body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (cookie) headers.Cookie = cookie;
  if (method !== "GET") headers.Origin = baseUrl;
  const response = await fetch(new URL(path, baseUrl), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  const setCookie = response.headers.get("set-cookie");
  return {
    status: response.status,
    json,
    cookie: setCookie ? setCookie.split(";")[0] : null,
  };
}

async function login(user) {
  const result = await call("/api/auth/login", {
    method: "POST",
    body: { email: user.email, password },
  });
  assert.equal(result.status, 200, JSON.stringify(result.json));
  assert.ok(result.cookie);
  return result.cookie;
}

async function removeStaleAnnouncementFixtures() {
  const stale = await prisma.user.findMany({
    where: {
      fullName: {
        in: ["organizer owner", "organizer other", "student student"],
      },
      contact: "+201000000097",
    },
    select: { userId: true },
  });
  const ids = stale.map((user) => user.userId);
  if (ids.length === 0) return;

  await prisma.$transaction(async (tx) => {
    await tx.savedAnnouncement.deleteMany({
      where: { studentId: { in: ids } },
    });
    await tx.announcement.deleteMany({
      where: { createdByOrganizerId: { in: ids } },
    });
    await tx.organization.deleteMany({ where: { organizerId: { in: ids } } });
    await tx.session.deleteMany({ where: { userId: { in: ids } } });
    await tx.student.deleteMany({ where: { userId: { in: ids } } });
    await tx.organizer.deleteMany({ where: { userId: { in: ids } } });
    await tx.user.deleteMany({ where: { userId: { in: ids } } });
  });
}

before(async () => {
  await removeStaleAnnouncementFixtures();
  organizer = await createUser("organizer", "owner");
  otherOrganizer = await createUser("organizer", "other");
  student = await createUser("student", "student");
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await prisma.$transaction(async (tx) => {
    await tx.savedAnnouncement.deleteMany({
      where: { studentId: { in: createdUserIds } },
    });
    await tx.announcement.deleteMany({
      where: { createdByOrganizerId: { in: createdUserIds } },
    });
    await tx.organization.deleteMany({
      where: { organizerId: { in: createdUserIds } },
    });
    await tx.session.deleteMany({ where: { userId: { in: createdUserIds } } });
    await tx.student.deleteMany({ where: { userId: { in: createdUserIds } } });
    await tx.organizer.deleteMany({ where: { userId: { in: createdUserIds } } });
    await tx.user.deleteMany({ where: { userId: { in: createdUserIds } } });
  });
  await prisma.$disconnect();
});

test("organizer lifecycle controls student visibility and saved announcements", async () => {
  const organizerCookie = await login(organizer);
  const otherOrganizerCookie = await login(otherOrganizer);
  const studentCookie = await login(student);
  const start = new Date(Date.now() - 60_000).toISOString();
  const end = new Date(Date.now() + 60 * 60 * 1000).toISOString();

  const created = await call("/api/organizer/announcements", {
    method: "POST",
    cookie: organizerCookie,
    body: {
      title: "Backend integration fair",
      imageUrl: "https://example.com/announcement-cover.png",
      description: "Visible only after publication",
      category: "event",
      publishStartAt: start,
      publishEndAt: end,
    },
  });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const announcementId = created.json.announcement.id;
  assert.equal(created.json.announcement.saveCount, 0);
  assert.equal(created.json.announcement.imageUrl, "https://example.com/announcement-cover.png");

  const hiddenDraft = await call("/api/announcements", {
    cookie: studentCookie,
  });
  assert.equal(hiddenDraft.status, 200);
  assert.equal(
    hiddenDraft.json.announcements.some(
      (announcement) => announcement.id === announcementId,
    ),
    false,
  );

  const otherCannotRead = await call(
    `/api/organizer/announcements/${announcementId}`,
    { cookie: otherOrganizerCookie },
  );
  assert.equal(otherCannotRead.status, 404);

  const published = await call(
    `/api/organizer/announcements/${announcementId}/publish`,
    { method: "POST", cookie: organizerCookie },
  );
  assert.equal(published.status, 200, JSON.stringify(published.json));

  const browse = await call("/api/announcements?search=integration", {
    cookie: studentCookie,
  });
  assert.equal(browse.status, 200);
  assert.equal(browse.json.announcements.length, 1);
  assert.equal(browse.json.announcements[0].isSaved, false);
  assert.equal(browse.json.announcements[0].imageUrl, created.json.announcement.imageUrl);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const saved = await call(`/api/announcements/${announcementId}/save`, {
      method: "PUT",
      cookie: studentCookie,
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.json));
  }

  const detail = await call(`/api/announcements/${announcementId}`, {
    cookie: studentCookie,
  });
  assert.equal(detail.status, 200);
  assert.equal(detail.json.announcement.isSaved, true);

  const savedList = await call("/api/announcements/saved", {
    cookie: studentCookie,
  });
  assert.equal(savedList.status, 200);
  assert.equal(savedList.json.announcements.length, 1);
  assert.equal(savedList.json.announcements[0].imageUrl, created.json.announcement.imageUrl);

  const ownedDetail = await call(`/api/organizer/announcements/${announcementId}`, { cookie: organizerCookie });
  assert.equal(ownedDetail.json.announcement.saveCount, 1, "Repeated saves must not inflate counts");
  const filteredList = await call("/api/organizer/announcements?state=draft", { cookie: organizerCookie });
  assert.equal(filteredList.json.announcements.length, 0);
  assert.equal(filteredList.json.totalSaves, 1, "Total must be independent of list state filter");
  const stats = await call("/api/organizer/announcements/statistics", { cookie: organizerCookie });
  assert.equal(stats.status, 200);
  assert.deepEqual(stats.json, { totalAnnouncements: 1, totalSaves: 1, publishedAnnouncements: 1 });
  const otherStats = await call("/api/organizer/announcements/statistics", { cookie: otherOrganizerCookie });
  assert.deepEqual(otherStats.json, { totalAnnouncements: 0, totalSaves: 0, publishedAnnouncements: 0 });

  const preserved = await call(`/api/organizer/announcements/${announcementId}`, {
    method: "PATCH", cookie: organizerCookie, body: { title: "Updated integration fair" },
  });
  assert.equal(preserved.json.announcement.imageUrl, created.json.announcement.imageUrl);
  const removedCover = await call(`/api/organizer/announcements/${announcementId}`, {
    method: "PATCH", cookie: organizerCookie, body: { imageUrl: null },
  });
  assert.equal(removedCover.json.announcement.imageUrl, null);

  const withdrawn = await call(
    `/api/organizer/announcements/${announcementId}/withdraw`,
    { method: "POST", cookie: organizerCookie },
  );
  assert.equal(withdrawn.status, 200);

  const hiddenAfterWithdraw = await call("/api/announcements", {
    cookie: studentCookie,
  });
  assert.equal(hiddenAfterWithdraw.status, 200);
  assert.equal(
    hiddenAfterWithdraw.json.announcements.some(
      (announcement) => announcement.id === announcementId,
    ),
    false,
  );

  const savedAfterWithdraw = await call("/api/announcements/saved", {
    cookie: studentCookie,
  });
  assert.equal(savedAfterWithdraw.status, 200);
  assert.equal(savedAfterWithdraw.json.announcements.length, 0);
  const statsAfterWithdraw = await call("/api/organizer/announcements/statistics", { cookie: organizerCookie });
  assert.deepEqual(statsAfterWithdraw.json, { totalAnnouncements: 1, totalSaves: 1, publishedAnnouncements: 0 });
  const unsaved = await call(`/api/announcements/${announcementId}/save`, { method: "DELETE", cookie: studentCookie });
  assert.equal(unsaved.status, 204);
  const statsAfterUnsave = await call("/api/organizer/announcements/statistics", { cookie: organizerCookie });
  assert.equal(statsAfterUnsave.json.totalSaves, 0);
  // Existing saved records must not leak into totals after soft deletion.
  await prisma.savedAnnouncement.create({ data: { studentId: student.userId, announcementId: Number(announcementId) } });
  const deleted = await call(`/api/organizer/announcements/${announcementId}`, { method: "DELETE", cookie: organizerCookie });
  assert.equal(deleted.status, 204);
  const statsAfterDelete = await call("/api/organizer/announcements/statistics", { cookie: organizerCookie });
  assert.deepEqual(statsAfterDelete.json, { totalAnnouncements: 0, totalSaves: 0, publishedAnnouncements: 0 });
});

test("cover upload enforces role, file type and size, and returns the stored URL", async () => {
  const { cloudinary } = await import("../dist/src/config/cloudinary.js");
  const { isCloudinaryConfigured } = await import("../dist/src/config/cloudinary.js");
  const organizerCookie = await login(organizer);
  const studentCookie = await login(student);
  const png = Buffer.from([137,80,78,71,13,10,26,10]);
  const upload = async (cookie, bytes, type) => {
    const form = new FormData();
    if (bytes) form.append("image", new Blob([bytes], { type }), "cover.png");
    const res = await fetch(`${baseUrl}/api/organizer/announcements/image`, {
      method: "POST", headers: { Cookie: cookie, Origin: baseUrl }, body: form,
    });
    return { status: res.status, json: await res.json() };
  };
  assert.equal((await upload(studentCookie, png, "image/png")).status, 403);
  assert.equal((await upload(organizerCookie)).json.error.code, "IMAGE_REQUIRED");
  assert.equal((await upload(organizerCookie, Buffer.from("not an image"), "image/png")).json.error.code, "INVALID_IMAGE_TYPE");
  assert.equal((await upload(organizerCookie, Buffer.alloc(5 * 1024 * 1024 + 1), "image/png")).json.error.code, "IMAGE_TOO_LARGE");
  const original = cloudinary.uploader.upload_stream;
  try {
    cloudinary.uploader.upload_stream = (_options, callback) => ({ end: () => callback(null, { secure_url: "https://example.com/uploaded-cover.png" }) });
    const result = await upload(organizerCookie, png, "image/png");
    if (isCloudinaryConfigured()) {
      assert.equal(result.status, 201);
      assert.equal(result.json.imageUrl, "https://example.com/uploaded-cover.png");
      cloudinary.uploader.upload_stream = (_options, callback) => ({ end: () => callback(new Error("Storage failure")) });
      assert.equal((await upload(organizerCookie, png, "image/png")).json.error.code, "IMAGE_UPLOAD_FAILED");
    } else {
      assert.equal(result.status, 503);
      assert.equal(result.json.error.code, "IMAGE_STORAGE_UNAVAILABLE");
    }
  } finally {
    cloudinary.uploader.upload_stream = original;
  }
});
