import { Router, type Request, type Response } from "express";
import { CreateMedicationInput } from "@familyhealth/shared";
import type { DoseDto, MedicationDto } from "@familyhealth/shared";
import { prisma } from "./db.js";
import { requireAuth, requireMemberRole } from "./middleware.js";

export const medicationsRouter = Router();
medicationsRouter.use(requireAuth);

// A dose is "late" (auto-flagged MISSED) once it's this far past due.
export const MISSED_GRACE_MS = 2 * 3600 * 1000;

// Materializes today's DoseLog rows for a member from their active schedules and
// flags stale PENDING rows as MISSED. Shared by the doses/today endpoint and the
// background notification check.
export async function materializeAndFlagDoses(memberId: string) {
  const schedules = await prisma.doseSchedule.findMany({
    where: { medication: { memberId, active: true } },
    include: { medication: true },
  });

  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const dow = now.getDay();

  for (const schedule of schedules) {
    if (schedule.daysOfWeek.length > 0 && !schedule.daysOfWeek.includes(dow)) continue;
    for (const time of schedule.timesOfDay) {
      const [h, m] = time.split(":").map(Number);
      const dueAt = new Date(startOfDay);
      dueAt.setHours(h, m, 0, 0);
      await prisma.doseLog.upsert({
        where: { scheduleId_dueAt: { scheduleId: schedule.id, dueAt } },
        create: { scheduleId: schedule.id, dueAt },
        update: {},
      });
    }
  }

  await prisma.doseLog.updateMany({
    where: {
      schedule: { medication: { memberId } },
      status: "PENDING",
      dueAt: { lt: new Date(now.getTime() - MISSED_GRACE_MS) },
    },
    data: { status: "MISSED" },
  });
}

medicationsRouter.get(
  "/members/:memberId/medications",
  requireMemberRole("ADMIN", "CAREGIVER", "MEMBER"),
  async (req, res) => {
    const meds = await prisma.medication.findMany({
      where: { memberId: String(req.params.memberId), active: true },
      include: { schedules: true, refill: true },
    });
    res.json(meds.map(toMedicationDto));
  }
);

medicationsRouter.post(
  "/members/:memberId/medications",
  requireMemberRole("ADMIN", "CAREGIVER"),
  async (req, res) => {
    const input = CreateMedicationInput.safeParse(req.body);
    if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });
    const med = await prisma.medication.create({
      data: {
        memberId: String(req.params.memberId),
        name: input.data.name,
        strength: input.data.strength,
        form: input.data.form,
        instructions: input.data.instructions,
        schedules: {
          create: {
            timesOfDay: input.data.timesOfDay,
            daysOfWeek: input.data.daysOfWeek,
            quantity: input.data.quantity,
          },
        },
        refill:
          input.data.pillsRemaining === undefined
            ? undefined
            : {
                create: {
                  pillsRemaining: input.data.pillsRemaining,
                  refillByDate: input.data.refillByDate ? new Date(input.data.refillByDate) : undefined,
                },
              },
      },
      include: { schedules: true, refill: true },
    });
    res.status(201).json(toMedicationDto(med));
  }
);

medicationsRouter.delete("/medications/:id", async (req, res) => {
  const med = await prisma.medication.findUnique({ where: { id: String(req.params.id) } });
  if (!med) return res.status(404).json({ error: "Medication not found" });
  await assertMemberRole(req.userId, med.memberId, res, "ADMIN", "CAREGIVER");
  if (res.headersSent) return;
  await prisma.medication.update({ where: { id: med.id }, data: { active: false } });
  res.status(204).end();
});

// Today's doses for a member: materializes any missing DoseLog rows for today from
// the member's schedules, auto-flags stale PENDING rows as MISSED, then returns the day.
medicationsRouter.get(
  "/members/:memberId/doses/today",
  requireMemberRole("ADMIN", "CAREGIVER", "MEMBER"),
  async (req, res) => {
    const memberId = String(req.params.memberId);
    await materializeAndFlagDoses(memberId);

    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(startOfDay);
    endOfDay.setDate(endOfDay.getDate() + 1);
    const doses = await prisma.doseLog.findMany({
      where: { schedule: { medication: { memberId } }, dueAt: { gte: startOfDay, lt: endOfDay } },
      include: { schedule: { include: { medication: true } } },
      orderBy: { dueAt: "asc" },
    });
    res.json(doses.map(toDoseDto));
  }
);

medicationsRouter.post("/doses/:id/take", async (req, res) => {
  await handleDoseAction(req, res, "TAKEN", true);
});

medicationsRouter.post("/doses/:id/skip", async (req, res) => {
  await handleDoseAction(req, res, "SKIPPED", false);
});

async function handleDoseAction(req: Request, res: Response, status: "TAKEN" | "SKIPPED", decrementRefill: boolean) {
  const dose = await prisma.doseLog.findUnique({
    where: { id: String(req.params.id) },
    include: { schedule: { include: { medication: { include: { refill: true } } } } },
  });
  if (!dose) return res.status(404).json({ error: "Dose not found" });
  await assertMemberRole(req.userId, dose.schedule.medication.memberId, res, "ADMIN", "CAREGIVER", "MEMBER");
  if (res.headersSent) return;

  await prisma.$transaction(async (tx) => {
    await tx.doseLog.update({
      where: { id: dose.id },
      data: { status, takenAt: status === "TAKEN" ? new Date() : null },
    });
    const refill = dose.schedule.medication.refill;
    if (decrementRefill && refill && refill.pillsRemaining > 0) {
      await tx.refill.update({
        where: { medicationId: dose.schedule.medicationId },
        data: { pillsRemaining: refill.pillsRemaining - dose.schedule.quantity },
      });
    }
  });
  res.status(204).end();
}

async function assertMemberRole(
  userId: string,
  memberId: string,
  res: { status: (n: number) => { json: (b: unknown) => void } },
  ...allowed: Array<"ADMIN" | "CAREGIVER" | "MEMBER">
) {
  const member = await prisma.memberProfile.findUnique({ where: { id: memberId } });
  if (!member) return res.status(404).json({ error: "Member not found" });
  const membership = await prisma.membership.findUnique({
    where: { userId_familyId: { userId, familyId: member.familyId } },
  });
  if (!membership || !allowed.includes(membership.role))
    return res.status(403).json({ error: "You don't have access to this family" });
}

type MedRow = {
  id: string;
  memberId: string;
  name: string;
  strength: string | null;
  form: string | null;
  instructions: string | null;
  active: boolean;
  schedules: { timesOfDay: string[]; daysOfWeek: number[]; quantity: number }[];
  refill: { pillsRemaining: number; refillByDate: Date | null } | null;
};

function toMedicationDto(m: MedRow): MedicationDto {
  const schedule = m.schedules[0];
  return {
    id: m.id,
    memberId: m.memberId,
    name: m.name,
    strength: m.strength,
    form: m.form,
    instructions: m.instructions,
    active: m.active,
    timesOfDay: schedule?.timesOfDay ?? [],
    daysOfWeek: schedule?.daysOfWeek ?? [],
    quantity: schedule?.quantity ?? 1,
    refill: m.refill
      ? { pillsRemaining: m.refill.pillsRemaining, refillByDate: m.refill.refillByDate?.toISOString().slice(0, 10) ?? null }
      : null,
  };
}

type DoseRow = {
  id: string;
  dueAt: Date;
  takenAt: Date | null;
  status: "PENDING" | "TAKEN" | "MISSED" | "SKIPPED";
  schedule: { medicationId: string; medication: { name: string; strength: string | null } };
};

function toDoseDto(d: DoseRow): DoseDto {
  return {
    id: d.id,
    medicationId: d.schedule.medicationId,
    medicationName: d.schedule.medication.name,
    strength: d.schedule.medication.strength,
    dueAt: d.dueAt.toISOString(),
    status: d.status,
    takenAt: d.takenAt?.toISOString() ?? null,
  };
}
