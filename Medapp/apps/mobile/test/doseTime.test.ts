import assert from "node:assert/strict";
import { test } from "node:test";
import { takenAtFor, hhmmOf } from "../src/lib/doseTime.ts";

// Local times, as the app picks them.
const local = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m);

test("a picked time lands on the dose's own day", () => {
  const due = local(6, 8).toISOString();
  assert.equal(takenAtFor(due, "09:15", local(6, 12))?.getTime(), local(6, 9, 15).getTime());
  assert.equal(takenAtFor(due, "07:45", local(6, 12))?.getTime(), local(6, 7, 45).getTime());
});

test("a time well before a night dose means after midnight", () => {
  const due = local(6, 21).toISOString();
  assert.equal(takenAtFor(due, "00:30", local(7, 9))?.getTime(), local(7, 0, 30).getTime());
});

test("a time that hasn't come yet is refused", () => {
  const due = local(6, 8).toISOString();
  assert.equal(takenAtFor(due, "11:00", local(6, 10)), null);
});

test("hhmmOf gives the picker's 24-hour value", () => {
  assert.equal(hhmmOf(local(6, 21, 5).toISOString()), "21:05");
});
