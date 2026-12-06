import assert from "node:assert/strict";
import { test } from "node:test";
import { dayMark, monthSummary } from "../src/lib/adherence.ts";

const day = (date: string, taken: number, total: number, missed = 0, skipped = 0) => ({ date, taken, total, missed, skipped });

test("a day reads full, missed, partial or still going", () => {
  assert.equal(dayMark(day("2026-12-01", 3, 3), false), "full");
  assert.equal(dayMark(day("2026-12-02", 2, 3, 1), false), "missed");
  assert.equal(dayMark(day("2026-12-03", 2, 3, 0, 1), false), "partial");
  assert.equal(dayMark(day("2026-12-07", 1, 3), true), "today");
  assert.equal(dayMark(day("2026-12-07", 3, 3), true), "full");
  assert.equal(dayMark(day("2026-12-07", 0, 3, 1), true), "missed");
  assert.equal(dayMark(undefined, false), "none");
});

test("the month counts finished days only", () => {
  const s = monthSummary([day("2026-12-01", 3, 3), day("2026-12-02", 2, 3, 1), day("2026-12-03", 2, 3, 0, 1), day("2026-12-04", 1, 3)], "2026-12-04");
  assert.deepEqual(s, { days: 3, fullDays: 1, missedDays: 1, percent: 78 });
  assert.equal(monthSummary([], "2026-12-04").percent, null);
});
