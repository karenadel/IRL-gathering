import assert from "node:assert/strict";
import test from "node:test";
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
