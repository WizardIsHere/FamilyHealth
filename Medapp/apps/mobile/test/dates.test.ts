/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, addMonths, ageLabel, diffDays, hhmmLabel, monthGrid, relativeDay, shortDate } from "../src/lib/dates.ts";

test("addDays crosses month and year boundaries", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
});

test("addMonths clamps to the last day of shorter months", () => {
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonths("2026-12-15", 1), "2027-01-15");
  assert.equal(addMonths("2026-12-06", -144), "2014-12-06");
});

test("monthGrid starts on Sunday and pads to whole weeks", () => {
  const dec = monthGrid(2026, 11); // 1 Dec 2026 is a Tuesday
  assert.equal(dec.length % 7, 0);
  assert.deepEqual(dec.slice(0, 3), [null, null, "2026-12-01"]);
  assert.equal(dec.filter(Boolean).length, 31);
});

test("relative day labels", () => {
  assert.equal(relativeDay("2026-12-06", "2026-12-06"), "Today");
  assert.equal(relativeDay("2026-12-05", "2026-12-06"), "Yesterday");
  assert.equal(relativeDay("2026-12-07", "2026-12-06"), "Tomorrow");
  assert.equal(relativeDay("2026-12-10", "2026-12-06"), shortDate("2026-12-10"));
  assert.equal(diffDays("2026-12-10", "2026-12-06"), 4);
});

test("ages switch from months to years at two", () => {
  assert.equal(ageLabel("1957-03-14", "2026-12-06"), "69 years");
  assert.equal(ageLabel("2025-06-18", "2026-12-06"), "17 months");
  assert.equal(ageLabel("2026-11-06", "2026-12-06"), "1 month");
  assert.equal(ageLabel("2024-12-07", "2026-12-06"), "23 months");
});

test("24h schedule times read as 12h labels", () => {
  assert.equal(hhmmLabel("08:00"), "8:00 AM");
  assert.equal(hhmmLabel("00:30"), "12:30 AM");
  assert.equal(hhmmLabel("21:15"), "9:15 PM");
});
