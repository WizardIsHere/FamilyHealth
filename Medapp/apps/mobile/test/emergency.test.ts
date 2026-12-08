import assert from "node:assert/strict";
import { test } from "node:test";
import type { MedicationDto } from "@familyhealth/shared";
import { emergencyText, missingEmergencyInfo } from "../src/lib/emergency.ts";

const appa = { name: "Appa", dob: "1953-09-02", sex: "MALE" as const };
const med = (name: string, strength: string, time: string, active = true): MedicationDto => ({
  id: name, memberId: "m", name, strength, form: "Tablet", instructions: null, active, timesOfDay: [time], daysOfWeek: [], quantity: 1, refill: null,
});

test("the card reads in the order a paramedic asks", () => {
  const text = emergencyText(
    appa,
    { bloodGroup: "O+", allergies: "None known", conditions: "High blood pressure", contacts: [{ name: "Priya", relation: "Daughter", phone: "+91 98765 43210" }] },
    [med("Telmisartan", "40 mg", "08:00"), med("Atorvastatin", "10 mg", "21:00"), med("Old pill", "5 mg", "08:00", false)],
    "2026-12-07"
  );
  assert.equal(
    text,
    [
      "EMERGENCY INFORMATION",
      "Appa, male, 73 years (born 2 September 1953)",
      "Blood group: O+",
      "Allergies: None known",
      "Conditions: High blood pressure",
      "Medicines: Telmisartan 40 mg, 8:00 AM, every day; Atorvastatin 10 mg, 9:00 PM, every day",
      "Call: Priya (daughter) +91 98765 43210",
      "Updated 7 December 2026, FamilyHealth",
    ].join("\n")
  );
});

test("unknowns say so instead of disappearing", () => {
  const text = emergencyText(appa, { bloodGroup: null, allergies: null, conditions: null, contacts: [] }, [], "2026-12-07");
  assert.match(text, /Blood group: Not recorded/);
  assert.match(text, /Allergies: Not recorded/);
  assert.match(text, /Medicines: none/);
  assert.match(text, /Call: Not recorded/);
});

test("the card asks for what's missing", () => {
  assert.deepEqual(missingEmergencyInfo(undefined), ["blood group", "allergies", "someone to call"]);
  assert.deepEqual(missingEmergencyInfo({ bloodGroup: "A+", allergies: "None known", conditions: null, contacts: [{ name: "P", phone: "123456" }] }), []);
});
