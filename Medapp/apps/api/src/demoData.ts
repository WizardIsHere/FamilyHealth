// Reference and demo data, shared by the seed scripts in prisma/ and the daily demo reset.
// The demo is SYNTHETIC: every person, medicine and value in it is made up.
import { randomBytes } from "node:crypto";
import { prisma } from "./db.js";
import { hashPassword } from "./auth.js";
import { generateVaccinationsForChild } from "./vaccinations.js";
import { zonedDate, zonedToUtc } from "./lib/time.js";

export const DEMO_EMAIL = "demo@familyhealth.app";
export const DEMO_PASSWORD = "demo-password";
const TZ = "Asia/Kolkata";

// India Universal Immunisation Programme (IAP/NIS) schedule, ages in completed weeks.
export const VACCINE_SCHEDULE = [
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

export async function seedVaccineSchedule() {
  for (const v of VACCINE_SCHEDULE) {
    await prisma.vaccineSchedule.upsert({
      where: { code: v.code },
      create: { code: v.code, name: v.name, dueAgeWeeks: v.dueAgeWeeks, country: "IN" },
      update: { name: v.name, dueAgeWeeks: v.dueAgeWeeks },
    });
  }
  return VACCINE_SCHEDULE.length;
}

const DEMO_OTHERS = [
  { email: "ravi.demo@familyhealth.app", name: "Ravi", role: "CAREGIVER" as const },
  { email: "karthik.demo@familyhealth.app", name: "Karthik", role: "VIEWER" as const },
];

/** The Iyer family: three people, four medicines, a month of history, two read reports. */
export async function seedDemo() {
  await prisma.user.deleteMany({ where: { email: { in: [DEMO_EMAIL, ...DEMO_OTHERS.map((o) => o.email)] } } });
  await prisma.family.deleteMany({ where: { name: "Iyer family (demo)" } });

  const user = await prisma.user.create({
    data: { email: DEMO_EMAIL, name: "Priya", passwordHash: await hashPassword(DEMO_PASSWORD) },
  });
  const family = await prisma.family.create({
    data: { name: "Iyer family (demo)", createdBy: user.id, memberships: { create: { userId: user.id, role: "ADMIN" } } },
  });

  // Two more people with access, so the People screen has something to show. Nobody can sign
  // in as them: their passwords are random and thrown away.
  for (const o of DEMO_OTHERS) {
    const other = await prisma.user.create({ data: { email: o.email, name: o.name, passwordHash: await hashPassword(randomBytes(24).toString("hex")) } });
    await prisma.membership.create({ data: { userId: other.id, familyId: family.id, role: o.role } });
  }

  const member = (name: string, dob: string, sex: "MALE" | "FEMALE", relation: string, avatarStyle: string) =>
    prisma.memberProfile.create({ data: { familyId: family.id, name, dob: new Date(dob), sex, relation, timezone: TZ, avatarStyle } });

  const amma = await member("Amma", "1957-03-14", "FEMALE", "Mother", "old_woman:medium");
  const appa = await member("Appa", "1953-09-02", "MALE", "Father", "old_man:medium-dark");
  const aarav = await member("Aarav", "2022-06-18", "MALE", "Son", "boy:medium");
  // An invite waiting for Appa to sign in to his own page.
  await prisma.invite.create({ data: { familyId: family.id, code: randomBytes(10).toString("hex").toUpperCase(), role: "MEMBER", memberProfileId: appa.id, expiresAt: new Date(Date.now() + 6 * 24 * 3600 * 1000) } });

  // What the emergency card and the doctor's summary show. Sample phone numbers.
  const priya = { name: "Priya", phone: "+91 98765 43210" };
  const medical = (id: string, bloodGroup: string, allergies: string, conditions: string | null, contacts: object[]) =>
    prisma.memberProfile.update({ where: { id }, data: { bloodGroup, allergies, conditions, emergencyContacts: contacts } });
  await medical(amma.id, "B+", "Sulfa drugs (rash)", "Type 2 diabetes, high blood pressure", [
    { ...priya, relation: "Daughter" },
    { name: "Ravi", relation: "Son", phone: "+91 98765 43211" },
  ]);
  await medical(appa.id, "O+", "None known", "High blood pressure, high cholesterol", [
    { ...priya, relation: "Daughter" },
    { name: "Ravi", relation: "Son", phone: "+91 98765 43211" },
  ]);
  await medical(aarav.id, "A+", "Peanuts", null, [
    { ...priya, relation: "Mother" },
    { name: "Karthik", relation: "Father", phone: "+91 98765 43212" },
  ]);
  await generateVaccinationsForChild(aarav.id, aarav.dob);

  // Mark the vaccines due long ago as given, leave the recent ones upcoming.
  const vax = await prisma.vaccination.findMany({ where: { memberId: aarav.id }, orderBy: { dueDate: "asc" } });
  for (const v of vax) {
    if (v.dueDate.getTime() < Date.now() - 60 * 24 * 3600 * 1000) {
      await prisma.vaccination.update({ where: { id: v.id }, data: { status: "GIVEN", givenDate: v.dueDate } });
    }
  }

  const med = (memberId: string, name: string, strength: string, times: string[], pills: number, instructions?: string) =>
    prisma.medication.create({
      data: {
        memberId,
        name,
        strength,
        form: "Tablet",
        instructions,
        startDate: new Date(Date.now() - 30 * 24 * 3600 * 1000),
        schedules: { create: { timesOfDay: times, daysOfWeek: [], quantity: 1 } },
        refill: { create: { pillsRemaining: pills } },
      },
      include: { schedules: true },
    });

  const meds = [
    await med(amma.id, "Metformin", "500 mg", ["08:00", "20:00"], 6, "After food"),
    await med(amma.id, "Amlodipine", "5 mg", ["08:00"], 42),
    await med(appa.id, "Telmisartan", "40 mg", ["08:00"], 24, "Before breakfast"),
    await med(appa.id, "Atorvastatin", "10 mg", ["21:00"], 18, "At bedtime"),
  ];

  // A month of history: mostly taken, a few missed or skipped, today's morning partly done.
  // Priya marks Amma's doses; Appa marks his own in Member Mode.
  const missedOn: Record<string, number[]> = { Telmisartan: [0, 22], Atorvastatin: [3, 19], Metformin: [6, 15] };
  const skippedOn: Record<string, number[]> = { Amlodipine: [13] };
  const notes: Record<string, string> = {
    "Metformin 2 20:00": "Gave it after dinner, she was asleep at 8",
    "Amlodipine 13 08:00": "Doctor said to skip it on the day of the scan",
  };
  const now = new Date();
  const today = zonedDate(now, TZ);
  const logs = [];
  for (let back = 30; back >= 0; back--) {
    for (const m of meds) {
      const s = m.schedules[0];
      for (const time of s.timesOfDay) {
        const [h, min] = time.split(":").map(Number);
        const dueAt = zonedToUtc(today.y, today.m, today.d - back, h, min, TZ);
        if (dueAt > now) continue;
        const late = now.getTime() - dueAt.getTime() > 60 * 60 * 1000;
        // Metformin's misses are the evening dose.
        const missed = (missedOn[m.name] ?? []).includes(back) && (m.name !== "Metformin" || time === "20:00");
        const skipped = !missed && (skippedOn[m.name] ?? []).includes(back);
        const marked = !missed;
        logs.push({
          scheduleId: s.id,
          dueAt,
          status: missed ? (late ? ("MISSED" as const) : ("PENDING" as const)) : skipped ? ("SKIPPED" as const) : ("TAKEN" as const),
          takenAt: missed || skipped ? null : new Date(dueAt.getTime() + (6 + ((back * 7 + h) % 23)) * 60 * 1000),
          notifiedAt: missed ? new Date() : null,
          markedById: marked ? user.id : null,
          selfMarked: marked && m.memberId === appa.id,
          note: notes[`${m.name} ${back} ${time}`] ?? null,
        });
      }
    }
  }
  await prisma.doseLog.createMany({ data: logs });

  // A lab report already read, with two values worth discussing.
  const report = await prisma.labReport.create({
    data: {
      memberId: amma.id,
      uploadedBy: user.id,
      fileKey: "demo-missing.jpg",
      fileType: "image",
      status: "READY",
      reportDate: new Date(Date.now() - 5 * 24 * 3600 * 1000),
    },
  });
  await prisma.labResult.createMany({
    data: [
      { reportId: report.id, testName: "HbA1c", value: "7.4", valueNum: 7.4, unit: "%", refLow: 4, refHigh: 5.6, flag: "CRITICAL" },
      { reportId: report.id, testName: "Fasting glucose", value: "132", valueNum: 132, unit: "mg/dL", refLow: 70, refHigh: 100, flag: "HIGH" },
      { reportId: report.id, testName: "Creatinine", value: "0.9", valueNum: 0.9, unit: "mg/dL", refLow: 0.6, refHigh: 1.1, flag: "NORMAL" },
      { reportId: report.id, testName: "Vitamin B12", value: "310", valueNum: 310, unit: "pg/mL", refLow: 200, refHigh: 900, flag: "NORMAL" },
    ],
  });
  await prisma.aiSummary.create({
    data: {
      reportId: report.id,
      model: "demo",
      summaryText:
        "Most results are in the expected range. HbA1c, which reflects average blood sugar over about three months, is above the reference range, and fasting glucose is also high. These are worth discussing with a doctor at the next visit.\n\nThis is not medical advice — please discuss these results with your doctor.",
    },
  });
  // An older report so trends have two points.
  const older = await prisma.labReport.create({
    data: { memberId: amma.id, uploadedBy: user.id, fileKey: "demo-missing-2.jpg", fileType: "image", status: "READY", reportDate: new Date(Date.now() - 95 * 24 * 3600 * 1000) },
  });
  await prisma.labResult.createMany({
    data: [
      { reportId: older.id, testName: "HbA1c", value: "7.9", valueNum: 7.9, unit: "%", refLow: 4, refHigh: 5.6, flag: "CRITICAL" },
      { reportId: older.id, testName: "Fasting glucose", value: "148", valueNum: 148, unit: "mg/dL", refLow: 70, refHigh: 100, flag: "HIGH" },
    ],
  });

  // Readings. Appa checks his blood pressure most mornings in Member Mode and it has come
  // down over the month, until a wedding dinner last night. Priya checks Amma's sugar.
  const at = (back: number, h: number, min: number) => zonedToUtc(today.y, today.m, today.d - back, h, min, TZ);
  const wobble = (i: number, k: number) => ((i * 37 + k * 11) % 9) - 4;
  const readings = [];
  for (let back = 30; back >= 2; back--) {
    if (back % 6 === 4) continue; // forgot that day
    readings.push({
      memberId: appa.id, kind: "BP" as const, takenAt: at(back, 7, 40 + (back % 4) * 3),
      systolic: Math.round(150 - (30 - back) * 0.5 + wobble(back, 1)),
      diastolic: Math.round(93 - (30 - back) * 0.3 + wobble(back, 2) / 2),
      pulse: 70 + wobble(back, 3), recordedById: user.id, selfRecorded: true,
    });
  }
  readings.push(
    { memberId: appa.id, kind: "BP" as const, takenAt: at(1, 21, 10), systolic: 148, diastolic: 94, pulse: 78, recordedById: user.id, selfRecorded: true, note: "After the wedding dinner. Will check again in the morning" },
  );
  if (at(0, 7, 45) < now)
    readings.push({ memberId: appa.id, kind: "BP" as const, takenAt: at(0, 7, 45), systolic: 142, diastolic: 90, pulse: 74, recordedById: user.id, selfRecorded: true });
  for (let back = 30; back >= 0; back--) {
    if (back % 2 === 0 && at(back, 7, 5) < now)
      readings.push({ memberId: amma.id, kind: "SUGAR" as const, context: "FASTING" as const, takenAt: at(back, 7, 5), sugar: back < 4 ? 121 + back : 128 + wobble(back, 4) * 2, recordedById: user.id });
    if (back % 7 === 3)
      readings.push({ memberId: amma.id, kind: "SUGAR" as const, context: "AFTER_MEAL" as const, takenAt: at(back, 14, 30), sugar: 168 + wobble(back, 5) * 4, recordedById: user.id, note: back === 24 ? "Had payasam at lunch" : null });
  }
  await prisma.reading.createMany({ data: readings });

  // Appointments: Appa's last visit with what the doctor said, the follow-up this week,
  // Amma's diabetes check, and Aarav at the children's clinic this evening.
  const appt = (memberId: string, back: number, h: number, min: number, doctor: string, purpose: string, place: string, notes: string | null) =>
    ({ memberId, startsAt: at(back, h, min), doctor, purpose, place, notes, createdById: user.id });
  await prisma.appointment.createMany({
    data: [
      appt(appa.id, 24, 11, 0, "Dr. Meera Rao", "Blood pressure check", "Rao Family Clinic, Jayanagar", "Keep Telmisartan at 40 mg. Check BP every morning and bring the readings. Walk 30 minutes a day, less salt."),
      appt(appa.id, -3, 10, 30, "Dr. Meera Rao", "Blood pressure review", "Rao Family Clinic, Jayanagar", "Show the morning readings. Ask about the high one after the wedding."),
      appt(amma.id, -9, 17, 0, "Dr. Suresh Iyengar", "Diabetes follow-up", "Iyengar Diabetes Centre, Basavanagudi", "Take the HbA1c report. Ask whether Metformin needs changing."),
      appt(aarav.id, 0, 17, 30, "Dr. Kavya Nair", "Cough for a week", "Nair Children's Clinic, Indiranagar", null),
    ],
  });
}

/** Public demo only: wipe every account and family, then lay the demo out again. */
export async function resetDemo() {
  await prisma.family.deleteMany({});
  await prisma.user.deleteMany({});
  await seedVaccineSchedule();
  await seedDemo();
}
