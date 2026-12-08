import assert from "node:assert/strict";
import { test } from "node:test";
import type { OverviewDto, OverviewDoseDto } from "@familyhealth/shared";
import { daySummary } from "../src/lib/summary.ts";

const member = (id: string, name: string) => ({
  id, name, familyId: "f", familyName: "Iyer family (demo)", dob: "1957-03-14", sex: "FEMALE" as const, relation: "Mother",
  isManaged: true, timezone: "Asia/Kolkata", avatarStyle: null, language: "en" as const, role: "ADMIN" as const, status: "green" as const,
  dosesToday: { total: 0, taken: 0, missed: 0 },
});
const local = (h: number) => new Date(2026, 11, 7, h).toISOString();
const dose = (memberId: string, name: string, h: number, status: OverviewDoseDto["status"]): OverviewDoseDto => ({
  id: `${memberId}-${name}-${h}`, memberId, memberName: memberId, medicationId: name, medicationName: name, strength: "500 mg",
  dueAt: local(h), status, takenAt: null,
});

test("one line per person: taken, missed, still to come, then other alerts", () => {
  const o: OverviewDto = {
    date: "2026-12-07",
    today: "2026-12-07",
    members: [member("a", "Amma"), member("b", "Appa Iyer"), member("c", "Aarav")],
    doses: [dose("a", "Metformin", 8, "TAKEN"), dose("a", "Amlodipine", 8, "MISSED"), dose("a", "Metformin", 20, "PENDING"), dose("b", "Telmisartan", 8, "TAKEN")],
    alerts: [
      { id: "1", kind: "MISSED_DOSE", severity: "red", memberId: "a", memberName: "Amma", title: "Amma missed Amlodipine", detail: "", targetId: "x" },
      { id: "2", kind: "REFILL_LOW", severity: "amber", memberId: "a", memberName: "Amma", title: "Amma's Metformin is running low", detail: "6 left, about 3 days", targetId: "y" },
    ],
    stock: [],
    appointments: [
      { id: "v1", memberId: "c", memberName: "Aarav", doctor: "Dr. Kavya Nair", purpose: "Cough for a week", place: null, startsAt: local(17), date: "2026-12-07", notes: null },
      { id: "v2", memberId: "b", memberName: "Appa", doctor: "Dr. Meera Rao", purpose: null, place: null, startsAt: new Date(2026, 11, 10, 10, 30).toISOString(), date: "2026-12-10", notes: null },
    ],
  };
  const text = daySummary(o, new Date(2026, 11, 7, 12).getTime());
  assert.equal(
    text,
    [
      "Iyer family, Mon 7 Dec",
      "Amma: 1 of 3 taken, missed Amlodipine 500 mg at 8:00 AM, 1 still to come.",
      "Appa: 1 of 1 taken.",
      "Aarav: no medicines today.",
      "",
      "Aarav: Dr. Kavya Nair at 5:00 PM (Cough for a week).",
      "",
      "Amma's Metformin is running low (6 left, about 3 days).",
      "",
      "Sent from FamilyHealth",
    ].join("\n")
  );
});
