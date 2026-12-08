import assert from "node:assert/strict";
import { test } from "node:test";
import type { AppointmentDto, MedicationDto, MemberProfileDto, ReadingDto } from "@familyhealth/shared";
import { buildVisitSummary, visitSummaryHtml } from "../src/lib/visitSummary.ts";

const now = new Date(2026, 11, 7, 12).getTime();
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();
const member: MemberProfileDto = {
  id: "m", familyId: "f", name: "Appa", dob: "1953-09-02", sex: "MALE", relation: "Father", isManaged: true, timezone: "Asia/Kolkata", avatarStyle: null, language: "en",
  medical: { bloodGroup: "O+", allergies: "None known", conditions: "High blood pressure", contacts: [] },
};
const med: MedicationDto = {
  id: "t", memberId: "m", name: "Telmisartan", strength: "40 mg", form: "Tablet", instructions: "Before breakfast", active: true, timesOfDay: ["08:00"], daysOfWeek: [], quantity: 1, refill: null,
};
const bp = (d: number, s: number, dia: number, flag: ReadingDto["flag"]): ReadingDto => ({
  id: `bp${d}`, memberId: "m", kind: "BP", systolic: s, diastolic: dia, pulse: 72, sugar: null, context: null, takenAt: at(d, 7, 40), note: null, recordedBy: null, flag,
});
const appt = (d: number, doctor: string, notes: string | null): AppointmentDto => ({
  id: doctor + d, memberId: "m", memberName: "Appa", doctor, purpose: "Blood pressure review", place: null, startsAt: at(d, 10, 30), date: `2026-12-${String(d).padStart(2, "0")}`, notes,
});

const summary = buildVisitSummary({
  member,
  meds: [med],
  adherence: [
    { date: "2026-12-04", total: 2, taken: 1, missed: 1, skipped: 0 },
    { date: "2026-12-05", total: 2, taken: 2, missed: 0, skipped: 0 },
    { date: "2026-12-06", total: 2, taken: 2, missed: 0, skipped: 0 },
    { date: "2026-12-07", total: 2, taken: 0, missed: 0, skipped: 0 }, // today: not counted yet
  ],
  bp: [bp(6, 148, 94, "HIGH"), bp(5, 136, 86, "NORMAL"), bp(4, 132, 84, "NORMAL")],
  sugar: [],
  reports: [],
  appointments: [appt(1, "Dr. Old", "Walk daily"), appt(10, "Dr. Rao", "Ask about the high one")],
  today: "2026-12-07",
  now,
});
const section = (title: string) => summary.sections.find((s) => s.title.startsWith(title));

test("the summary has what the doctor needs, and leaves out what's empty", () => {
  assert.deepEqual(summary.sections.map((s) => s.title), [
    "About",
    "Medicines now",
    "Doses, last 30 days",
    "Blood pressure at home, last 30 days",
    "This visit",
    "Last visit",
  ]);
  assert.equal(section("About")!.lines![1], "Blood group: O+");
  assert.deepEqual(section("Medicines now")!.table!.rows[0], ["Telmisartan 40 mg", "1 tablet, 8:00 AM, every day", "Before breakfast"]);
});

test("doses count finished days only", () => {
  assert.deepEqual(section("Doses")!.lines, ["Taken 5 of 6 doses (83%).", "Missed a dose on 1 day: 4 Dec."]);
});

test("blood pressure: average, extremes, and out-of-range readings in bold", () => {
  const s = section("Blood pressure")!;
  assert.equal(s.lines![0], "3 readings, average 139/88 mmHg.");
  assert.equal(s.lines![1], "Highest 148/94 on Sun 6 Dec; lowest 132/84 on Fri 4 Dec.");
  assert.equal(s.lines![2], "1 reading at or above 140/90.");
  assert.deepEqual(s.table!.strong, [0]);
});

test("the next and last visits carry their notes", () => {
  assert.deepEqual(section("This visit")!.lines, ["Dr. Rao, Thu 10 Dec, 10:30 AM, Blood pressure review.", "To ask or show: Ask about the high one"]);
  assert.equal(section("Last visit")!.lines![1], "Notes: Walk daily");
});

test("the printed page escapes what the family typed", () => {
  const html = visitSummaryHtml({ ...summary, sections: [{ title: "About", lines: ["<script>alert(1)</script> & co"] }] });
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; co/);
  assert.doesNotMatch(html, /<script>/);
});
