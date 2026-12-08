// The emergency card as plain text: what the QR code holds and what "Share" sends.
// Plain text, so any phone camera reads it with no app and no internet, and no health
// details sit behind a public link.
import type { MedicalInfoDto, MedicationDto, MemberProfileDto } from "@familyhealth/shared";
import { ageLabel, longDate, todayDay } from "./dates";
import { scheduleLine } from "./schedule";

const SEX = { MALE: "male", FEMALE: "female", OTHER: "" } as const;

export const NOT_RECORDED = "Not recorded";

export function medicineLine(m: Pick<MedicationDto, "name" | "strength" | "timesOfDay" | "daysOfWeek" | "quantity">) {
  return `${m.name}${m.strength ? ` ${m.strength}` : ""}, ${scheduleLine(m)}`;
}

/** Facts in the order a paramedic asks for them. Unknowns say so, rather than vanishing. */
export function emergencyFacts(member: Pick<MemberProfileDto, "name" | "dob" | "sex">, medical: MedicalInfoDto | undefined, meds: MedicationDto[], today = todayDay()) {
  const active = meds.filter((m) => m.active);
  return {
    who: [member.name, SEX[member.sex], ageLabel(member.dob, today)].filter(Boolean).join(", "),
    born: longDate(member.dob),
    bloodGroup: medical?.bloodGroup ?? NOT_RECORDED,
    allergies: medical?.allergies ?? NOT_RECORDED,
    conditions: medical?.conditions ?? NOT_RECORDED,
    medicines: active.map(medicineLine),
    contacts: (medical?.contacts ?? []).map((c) => `${c.name}${c.relation ? ` (${c.relation.toLowerCase()})` : ""} ${c.phone}`),
  };
}

export function emergencyText(member: Pick<MemberProfileDto, "name" | "dob" | "sex">, medical: MedicalInfoDto | undefined, meds: MedicationDto[], today = todayDay()) {
  const f = emergencyFacts(member, medical, meds, today);
  return [
    "EMERGENCY INFORMATION",
    `${f.who} (born ${f.born})`,
    `Blood group: ${f.bloodGroup}`,
    `Allergies: ${f.allergies}`,
    `Conditions: ${f.conditions}`,
    `Medicines: ${f.medicines.length ? f.medicines.join("; ") : "none"}`,
    `Call: ${f.contacts.length ? f.contacts.join("; ") : NOT_RECORDED}`,
    `Updated ${longDate(today)}, FamilyHealth`,
  ].join("\n");
}

/** True when a card is missing something a paramedic would ask for. */
export function missingEmergencyInfo(medical: MedicalInfoDto | undefined): string[] {
  const missing: string[] = [];
  if (!medical?.bloodGroup) missing.push("blood group");
  if (medical?.allergies == null) missing.push("allergies");
  if (!medical?.contacts.length) missing.push("someone to call");
  return missing;
}
