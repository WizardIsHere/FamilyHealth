import { prisma } from "../src/db.js";

// India Universal Immunisation Programme (IAP/NIS) schedule, ages in completed weeks.
const SCHEDULE = [
  { code: "BCG", name: "BCG", dueAgeWeeks: 0 },
  { code: "OPV-0", name: "OPV (birth dose)", dueAgeWeeks: 0 },
  { code: "HEPB-1", name: "Hepatitis B - 1", dueAgeWeeks: 0 },
  { code: "OPV-1", name: "OPV - 1", dueAgeWeeks: 6 },
  { code: "PENTA-1", name: "Pentavalent - 1", dueAgeWeeks: 6 },
  { code: "RVV-1", name: "Rotavirus - 1", dueAgeWeeks: 6 },
  { code: "FIPV-1", name: "fIPV - 1", dueAgeWeeks: 6 },
  { code: "OPV-2", name: "OPV - 2", dueAgeWeeks: 10 },
  { code: "PENTA-2", name: "Pentavalent - 2", dueAgeWeeks: 10 },
  { code: "RVV-2", name: "Rotavirus - 2", dueAgeWeeks: 10 },
  { code: "OPV-3", name: "OPV - 3", dueAgeWeeks: 14 },
  { code: "PENTA-3", name: "Pentavalent - 3", dueAgeWeeks: 14 },
  { code: "RVV-3", name: "Rotavirus - 3", dueAgeWeeks: 14 },
  { code: "FIPV-2", name: "fIPV - 2", dueAgeWeeks: 14 },
  { code: "MR-1", name: "Measles-Rubella - 1", dueAgeWeeks: 39 },
  { code: "JE-1", name: "Japanese Encephalitis - 1", dueAgeWeeks: 39 },
  { code: "VIT-A-1", name: "Vitamin A - 1st dose", dueAgeWeeks: 39 },
  { code: "DPT-B1", name: "DPT Booster - 1", dueAgeWeeks: 78 },
  { code: "MR-2", name: "Measles-Rubella - 2", dueAgeWeeks: 78 },
  { code: "OPV-B", name: "OPV Booster", dueAgeWeeks: 78 },
  { code: "JE-2", name: "Japanese Encephalitis - 2", dueAgeWeeks: 78 },
  { code: "DPT-B2", name: "DPT Booster - 2", dueAgeWeeks: 260 },
  { code: "TD-10", name: "Td - 10 years", dueAgeWeeks: 520 },
  { code: "TD-16", name: "Td - 16 years", dueAgeWeeks: 832 },
];

for (const v of SCHEDULE) {
  await prisma.vaccineSchedule.upsert({
    where: { code: v.code },
    create: { code: v.code, name: v.name, dueAgeWeeks: v.dueAgeWeeks, country: "IN" },
    update: { name: v.name, dueAgeWeeks: v.dueAgeWeeks },
  });
}
console.log(`Seeded ${SCHEDULE.length} VaccineSchedule rows`);
process.exit(0);
