import assert from "node:assert/strict";
import { test } from "node:test";
import type { DoseDto } from "@familyhealth/shared";
import { planReminders, NUDGE_AFTER_MS, MAX_SCHEDULED } from "../src/lib/reminders.ts";

const at = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 7, h, m)).toISOString();
const dose = (dueAt: string, over: Partial<DoseDto> = {}): DoseDto => ({
  id: `d-${dueAt}-${over.medicationName ?? "Metformin"}`,
  medicationId: "m1",
  medicationName: "Metformin",
  strength: "500 mg",
  form: "Tablet",
  instructions: "After food",
  dueAt,
  status: "PENDING",
  takenAt: null,
  quantity: 1,
  ...over,
});
const time = (iso: string) => iso.slice(11, 16);

test("one reminder at the due time and a nudge 20 minutes later", () => {
  const plan = planReminders("amma", [dose(at(8))], new Date(at(7)), time);
  assert.equal(plan.length, 2);
  assert.equal(plan[0].title, "Time for Metformin 500 mg");
  assert.equal(plan[0].body, "1 tablet · After food");
  assert.equal(plan[0].at.toISOString(), at(8));
  assert.equal(plan[1].at.getTime(), new Date(at(8)).getTime() + NUDGE_AFTER_MS);
  assert.match(plan[1].title, /^Still to take/);
  assert.equal(plan[1].data.nudge, true);
});

test("doses due together share one reminder", () => {
  const plan = planReminders("amma", [dose(at(8)), dose(at(8), { medicationName: "Amlodipine", strength: "5 mg" })], new Date(at(7)), time);
  assert.equal(plan.filter((r) => !r.data.nudge).length, 1);
  assert.equal(plan[0].title, "Time for 2 medicines");
  assert.equal(plan[0].body, "Metformin 500 mg, Amlodipine 5 mg");
});

test("taken, skipped and past doses get no reminder; a just-passed dose keeps its nudge", () => {
  const plan = planReminders(
    "amma",
    [dose(at(6), { status: "TAKEN" }), dose(at(6, 30), { status: "SKIPPED" }), dose(at(7, 50)), dose(at(5))],
    new Date(at(8)),
    time
  );
  assert.deepEqual(plan.map((r) => [r.data.dueAt, r.data.nudge]), [[at(7, 50), true]]);
});

test("ids are stable and the plan is capped for iOS", () => {
  const many = Array.from({ length: 50 }, (_, i) => dose(new Date(Date.UTC(2026, 11, 8, 0, i * 10)).toISOString()));
  const a = planReminders("amma", many, new Date(at(7)), time);
  const b = planReminders("amma", many, new Date(at(7)), time);
  assert.equal(a.length, MAX_SCHEDULED);
  assert.deepEqual(a.map((r) => r.id), b.map((r) => r.id));
  assert.ok(a.every((r, i) => i === 0 || a[i - 1].at <= r.at));
});
