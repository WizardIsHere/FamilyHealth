// Demo data for local development and screenshots. SYNTHETIC: every person, medicine
// and value here is made up. Run: npm run demo -w apps/api (after migrate + seed).
// Login: demo@familyhealth.app / demo-password
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/auth.js";
import { generateVaccinationsForChild } from "../src/vaccinations.js";
import { zonedDate, zonedToUtc } from "../src/lib/time.js";

const prisma = new PrismaClient();
const TZ = "Asia/Kolkata";
const EMAIL = "demo@familyhealth.app";

async function main() {
  await prisma.user.deleteMany({ where: { email: EMAIL } });
  await prisma.family.deleteMany({ where: { name: "Iyer family (demo)" } });

  const user = await prisma.user.create({
    data: { email: EMAIL, name: "Priya", passwordHash: await hashPassword("demo-password") },
  });
  const family = await prisma.family.create({
    data: { name: "Iyer family (demo)", createdBy: user.id, memberships: { create: { userId: user.id, role: "ADMIN" } } },
  });

  const member = (name: string, dob: string, sex: "MALE" | "FEMALE", relation: string, avatarStyle: string) =>
    prisma.memberProfile.create({ data: { familyId: family.id, name, dob: new Date(dob), sex, relation, timezone: TZ, avatarStyle } });

  const amma = await member("Amma", "1957-03-14", "FEMALE", "Mother", "old_woman:medium");
  const appa = await member("Appa", "1953-09-02", "MALE", "Father", "old_man:medium-dark");
  const aarav = await member("Aarav", "2022-06-18", "MALE", "Son", "boy:medium");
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

  // Seven days of history: mostly taken, a couple missed, today's morning partly done.
  const now = new Date();
  const today = zonedDate(now, TZ);
  for (let back = 7; back >= 0; back--) {
    for (const m of meds) {
      const s = m.schedules[0];
      for (const time of s.timesOfDay) {
        const [h, min] = time.split(":").map(Number);
        const dueAt = zonedToUtc(today.y, today.m, today.d - back, h, min, TZ);
        if (dueAt > now) continue;
        const late = now.getTime() - dueAt.getTime() > 60 * 60 * 1000;
        const missed = (back === 0 && m.name === "Telmisartan") || (back === 3 && m.name === "Atorvastatin");
        await prisma.doseLog.create({
          data: {
            scheduleId: s.id,
            dueAt,
            status: missed ? (late ? "MISSED" : "PENDING") : "TAKEN",
            takenAt: missed ? null : new Date(dueAt.getTime() + 10 * 60 * 1000),
            notifiedAt: missed ? new Date() : null,
          },
        });
      }
    }
  }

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

  console.log(`Demo ready. Log in as ${EMAIL} / demo-password`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
