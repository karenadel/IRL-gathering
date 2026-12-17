import assert from "node:assert/strict";
import test from "node:test";
import "dotenv/config";
import { renderReminderEmail } from "../dist/src/features/saved-outings/reminder-email.template.js";

const input = {
  studentName: "Yasmine",
  title: "Golden hour photo walk",
  startAt: new Date("2026-12-18T22:30:00Z"),
  venueName: "Campus garden",
  generalArea: "Giza",
};

test("reminder uses Cairo's local date and time across a UTC date boundary", () => {
  const html = renderReminderEmail(input);
  const date = new Intl.DateTimeFormat("en-EG", { timeZone: "Africa/Cairo", dateStyle: "full" }).format(input.startAt);
  const time = new Intl.DateTimeFormat("en-EG", { timeZone: "Africa/Cairo", timeStyle: "short" }).format(input.startAt);
  assert.match(html, /Hi Yasmine/);
  assert.ok(html.includes(date));
  assert.ok(html.includes(time));
  assert.match(html, /Cairo time/);
  assert.match(html, /Golden hour photo walk/);
  assert.match(html, /Campus garden/);
  assert.match(html, /Giza/);
  assert.match(html, /doesn't reserve a place/);
  assert.doesNotMatch(html, /<img|<script|https?:\/\//i);
});

test("all user content is escaped and absent general areas produce no null placeholder", () => {
  const html = renderReminderEmail({ ...input, studentName: "<script>bad</script>", title: '<img src="x">', venueName: "A & B", generalArea: null });
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /&lt;img src=&quot;x&quot;&gt;/);
  assert.match(html, /A &amp; B/);
  assert.doesNotMatch(html, /<script|<img|null|undefined/);
  const area = renderReminderEmail({ ...input, generalArea: '<a href="x">Area</a>' });
  assert.match(area, /&lt;a href=&quot;x&quot;&gt;Area&lt;\/a&gt;/);
});

test("the reminder scheduler sends the branded HTML and plain-text fallback to Mailjet", async () => {
  const { processOutingReminders } = await import("../dist/src/features/saved-outings/reminder.scheduler.js");
  const { prisma } = await import("../dist/src/config/prisma.js");
  const { env } = await import("../dist/src/config/env.js");
  const originalFind = prisma.savedOuting.findMany;
  const originalUpdate = prisma.savedOuting.updateMany;
  const originalFetch = globalThis.fetch;
  const originalTransport = env.mail.transport;
  let payload;
  prisma.savedOuting.findMany = async () => [{
    studentId: 1, outingId: 1,
    student: { user: { fullName: input.studentName, email: "preview@example.test" } },
    outing: { title: input.title, startAt: input.startAt, venue: { venueName: input.venueName, generalArea: input.generalArea } },
  }];
  prisma.savedOuting.updateMany = async () => ({ count: 1 });
  globalThis.fetch = async (_url, options) => {
    payload = JSON.parse(options.body).Messages[0];
    return { ok: true, json: async () => ({ Messages: [{ Status: "success" }] }) };
  };
  env.mail.transport = "mailjet";
  try {
    await processOutingReminders();
    assert.match(payload.HTMLPart, /YOUR OUTING REMINDER/);
    assert.match(payload.HTMLPart, /Golden hour photo walk/);
    assert.match(payload.TextPart, /Reminder: Golden hour photo walk/);
  } finally {
    prisma.savedOuting.findMany = originalFind;
    prisma.savedOuting.updateMany = originalUpdate;
    globalThis.fetch = originalFetch;
    env.mail.transport = originalTransport;
    await prisma.$disconnect();
  }
});
