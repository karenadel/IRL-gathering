import assert from "node:assert/strict";
import test from "node:test";
import { outingEndDateTime } from "../src/features/outings/utils/outingSchedule.ts";

test("10 PM to 1 AM ends the next day, with a three-hour duration", () => {
  const end = outingEndDateTime("2026-12-18", "22:00", "01:00");
  assert.equal(end, "2026-12-19T01:00");
  assert.equal((Date.parse(`${end}Z`) - Date.parse("2026-12-18T22:00Z")) / 3_600_000, 3);
});

test("overnight end dates roll across month, year and leap-day boundaries", () => {
  assert.equal(outingEndDateTime("2026-12-31", "22:00", "00:00"), "2027-01-01T00:00");
  assert.equal(outingEndDateTime("2028-02-28", "23:00", "01:00"), "2028-02-29T01:00");
  assert.equal(outingEndDateTime("2028-02-29", "23:00", "01:00"), "2028-03-01T01:00");
});

test("editing the start time or date recomputes the end day without accumulating days", () => {
  assert.equal(outingEndDateTime("2026-12-18", "09:00", "17:00"), "2026-12-18T17:00");
  assert.equal(outingEndDateTime("2026-12-18", "22:00", "17:00"), "2026-12-19T17:00");
  assert.equal(outingEndDateTime("2026-12-19", "22:00", "17:00"), "2026-12-20T17:00");
  assert.equal(outingEndDateTime("2026-12-19", "09:00", "17:00"), "2026-12-19T17:00");
});

test("missing values remain incomplete and equal times do not become a 24-hour outing", () => {
  assert.equal(outingEndDateTime("", "22:00", "01:00"), "");
  assert.equal(outingEndDateTime("2026-12-18", "22:00", ""), "2026-12-18T");
  assert.equal(outingEndDateTime("2026-12-18", "", "01:00"), "2026-12-18T01:00");
  assert.equal(outingEndDateTime("2026-12-18", "22:00", "22:00"), "2026-12-18T22:00");
});
