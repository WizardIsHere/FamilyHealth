import { Router, type Request, type Response } from "express";
import { CreateMedicationInput } from "@familyhealth/shared";
import type { DoseDto, MedicationDto } from "@familyhealth/shared";
import { prisma } from "./db.js";
import { requireAuth, requireMemberRole, checkMemberAccess } from "./middleware.js";
import { DoseActionInput, UpdateDoseInput, UpdateMedicationInput } from "@familyhealth/shared";
import { startOfLocalDay, zonedDate, zonedToUtc } from "./lib/time.js";

export const medicationsRouter = Router();
medicationsRouter.use(requireAuth);

// A dose is "late" (auto-flagged MISSED) once it's this far past due.
export const MISSED_GRACE_MS = 60 * 60 * 1000;
// A dose marked taken late can be dated back to at most this long before it was due.
const EARLY_LIMIT_MS = 12 * 60 * 60 * 1000;

/** Who marked a dose and its note, as the app shows them. */
export function markFields(l: { selfMarked: boolean; note: string | null; markedBy: { name: string } | null }) {
  return { markedBy: l.selfMarked || !l.markedBy ? null : l.markedBy.name.split(" ")[0], note: l.note };
}

/** A takenAt from the app must lie between a while before the dose was due and now. */
function checkTakenAt(takenAt: Date, dueAt: Date): string | null {
  if (takenAt.getTime() > Date.now() + 2 * 60 * 1000) return "That time hasn't come yet";
  if (takenAt.getTime() < dueAt.getTime() - EARLY_LIMIT_MS) return "That is long before this dose was due";
  return null;
}

const doseInclude = { schedule: { include: { medication: true } }, markedBy: { select: { name: true } } } as const;

// Materializes DoseLog rows for the next 48h (today + tomorrow in the member's own
// timezone) from their active schedules and flags stale PENDING rows as MISSED.
// Shared by the doses/today endpoint and the background notification check.
export async function materializeAndFlagDoses(memberId: string) {
  const member = await prisma.memberProfile.findUnique({ where: { id: memberId }, select: { timezone: true } });
  if (!member) return;
  const tz = member.timezone;

  const schedules = await prisma.doseSchedule.findMany({
    where: { medication: { memberId, active: true } },
  });

  const now = new Date();
  const rows: { scheduleId: string; dueAt: Date }[] = [];
  for (const dayOffset of [0, 1]) {
    const dayStart = startOfLocalDay(now, tz, dayOffset);
    const { y, m, d, dow } = zonedDate(new Date(dayStart.getTime() + 12 * 3600 * 1000), tz);
    for (const schedule of schedules) {
      if (schedule.daysOfWeek.length > 0 && !schedule.daysOfWeek.includes(dow)) continue;
      for (const time of schedule.timesOfDay) {
        const [h, min] = time.split(":").map(Number);
        rows.push({ scheduleId: schedule.id, dueAt: zonedToUtc(y, m, d, h, min, tz) });
      }
    }
  }
  if (rows.length) await prisma.doseLog.createMany({ data: rows, skipDuplicates: true });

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

async function loadMedicationFor(req: Request, res: Response, ...allowed: Array<"ADMIN" | "CAREGIVER" | "MEMBER">) {
  const med = await prisma.medication.findUnique({ where: { id: String(req.params.id) } });
  if (!med) {
    res.status(404).json({ error: "Medication not found" });
    return null;
  }
  const access = await checkMemberAccess(req.userId, med.memberId, allowed);
  if (!access.ok) {
    res.status(access.status).json({ error: access.error });
    return null;
  }
  return med;
}

medicationsRouter.delete("/medications/:id", async (req, res) => {
  const med = await loadMedicationFor(req, res, "ADMIN", "CAREGIVER");
  if (!med) return;
  await prisma.medication.update({ where: { id: med.id }, data: { active: false } });
  res.status(204).end();
});

medicationsRouter.patch("/medications/:id", async (req, res) => {
  const input = UpdateMedicationInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });
  const med = await loadMedicationFor(req, res, "ADMIN", "CAREGIVER");
  if (!med) return;
  const d = input.data;
  const schedule = await prisma.doseSchedule.findFirst({ where: { medicationId: med.id } });
  const scheduleData = {
    ...(d.timesOfDay ? { timesOfDay: d.timesOfDay } : {}),
    ...(d.daysOfWeek ? { daysOfWeek: d.daysOfWeek } : {}),
    ...(d.quantity ? { quantity: d.quantity } : {}),
  };
  const updated = await prisma.medication.update({
    where: { id: med.id },
    data: {
      ...(d.name !== undefined ? { name: d.name } : {}),
      ...(d.strength !== undefined ? { strength: d.strength } : {}),
      ...(d.form !== undefined ? { form: d.form } : {}),
      ...(d.instructions !== undefined ? { instructions: d.instructions } : {}),
      ...(schedule && Object.keys(scheduleData).length
        ? { schedules: { update: { where: { id: schedule.id }, data: scheduleData } } }
        : {}),
      ...(d.pillsRemaining !== undefined || d.refillByDate !== undefined
        ? {
            refill: {
              upsert: {
                create: {
                  pillsRemaining: d.pillsRemaining ?? 0,
                  refillByDate: d.refillByDate ? new Date(d.refillByDate) : undefined,
                },
                // Topping up re-arms the low-supply reminder.
                update: {
                  ...(d.pillsRemaining !== undefined ? { pillsRemaining: d.pillsRemaining, notifiedAt: null } : {}),
                  ...(d.refillByDate !== undefined ? { refillByDate: d.refillByDate ? new Date(d.refillByDate) : null } : {}),
                },
              },
            },
          }
        : {}),
    },
    include: { schedules: true, refill: true },
  });
  res.json(toMedicationDto(updated));
});

// Today's doses for a member: materializes any missing DoseLog rows for today from
// the member's schedules, auto-flags stale PENDING rows as MISSED, then returns the day.
medicationsRouter.get(
  "/members/:memberId/doses/today",
  requireMemberRole("ADMIN", "CAREGIVER", "MEMBER"),
  async (req, res) => {
    const memberId = String(req.params.memberId);
    await materializeAndFlagDoses(memberId);

    const member = await prisma.memberProfile.findUniqueOrThrow({ where: { id: memberId }, select: { timezone: true } });
    const startOfDay = startOfLocalDay(new Date(), member.timezone);
    const endOfDay = startOfLocalDay(new Date(), member.timezone, 1);
    const doses = await prisma.doseLog.findMany({
      where: { schedule: { medication: { memberId } }, dueAt: { gte: startOfDay, lt: endOfDay } },
      include: doseInclude,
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

// Puts a taken or skipped dose back to not-yet-taken (the app's Undo). A dose that was
// TAKEN returns its tablets to the supply count. The next read re-flags it MISSED if it
// is past due; notifiedAt is left alone, so a dose already reported missed isn't re-sent.
medicationsRouter.post("/doses/:id/undo", async (req, res) => {
  const dose = await prisma.doseLog.findUnique({
    where: { id: String(req.params.id) },
    include: { schedule: { include: { medication: true } } },
  });
  if (!dose) return res.status(404).json({ error: "Dose not found" });
  const access = await checkMemberAccess(req.userId, dose.schedule.medication.memberId, ["ADMIN", "CAREGIVER", "MEMBER"]);
  if (!access.ok) return res.status(access.status).json({ error: access.error });

  if (dose.status !== "TAKEN" && dose.status !== "SKIPPED") return res.status(204).end(); // nothing to undo

  await prisma.$transaction(async (tx) => {
    // Only if nobody changed it since we read it, so a double tap can't return tablets twice.
    const { count } = await tx.doseLog.updateMany({
      where: { id: dose.id, status: dose.status },
      data: { status: "PENDING", takenAt: null, markedById: null, selfMarked: false, note: null },
    });
    if (count === 0 || dose.status !== "TAKEN") return;
    await tx.refill.updateMany({
      where: { medicationId: dose.schedule.medicationId },
      data: { pillsRemaining: { increment: dose.schedule.quantity } },
    });
  });
  await materializeAndFlagDoses(dose.schedule.medication.memberId);
  res.status(204).end();
});

// Corrects a dose already marked: the time it was really taken, or its note.
medicationsRouter.patch("/doses/:id", async (req, res) => {
  const input = UpdateDoseInput.safeParse(req.body ?? {});
  if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });
  const dose = await prisma.doseLog.findUnique({ where: { id: String(req.params.id) }, include: doseInclude });
  if (!dose) return res.status(404).json({ error: "Dose not found" });
  const access = await checkMemberAccess(req.userId, dose.schedule.medication.memberId, ["ADMIN", "CAREGIVER", "MEMBER"]);
  if (!access.ok) return res.status(access.status).json({ error: access.error });

  let takenAt: Date | undefined;
  if (input.data.takenAt) {
    if (dose.status !== "TAKEN") return res.status(400).json({ error: "Only a dose marked taken has a time to change" });
    takenAt = new Date(input.data.takenAt);
    const problem = checkTakenAt(takenAt, dose.dueAt);
    if (problem) return res.status(400).json({ error: problem });
  }
  const updated = await prisma.doseLog.update({
    where: { id: dose.id },
    data: {
      ...(takenAt ? { takenAt } : {}),
      ...(input.data.note !== undefined ? { note: input.data.note || null } : {}),
    },
    include: doseInclude,
  });
  res.json(toDoseDto(updated));
});

async function handleDoseAction(req: Request, res: Response, status: "TAKEN" | "SKIPPED", decrementRefill: boolean) {
  const input = DoseActionInput.safeParse(req.body ?? {});
  if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });
  const dose = await prisma.doseLog.findUnique({
    where: { id: String(req.params.id) },
    include: { schedule: { include: { medication: true } } },
  });
  if (!dose) return res.status(404).json({ error: "Dose not found" });
  const access = await checkMemberAccess(req.userId, dose.schedule.medication.memberId, ["ADMIN", "CAREGIVER", "MEMBER"]);
  if (!access.ok) return res.status(access.status).json({ error: access.error });

  const takenAt = status === "TAKEN" ? (input.data.takenAt ? new Date(input.data.takenAt) : new Date()) : null;
  if (takenAt && input.data.takenAt) {
    const problem = checkTakenAt(takenAt, dose.dueAt);
    if (problem) return res.status(400).json({ error: problem });
  }

  await prisma.$transaction(async (tx) => {
    // Idempotent: a dose already TAKEN is never re-applied (no double refill decrement).
    const { count } = await tx.doseLog.updateMany({
      where: { id: dose.id, status: status === "TAKEN" ? { not: "TAKEN" } : { in: ["PENDING", "MISSED"] } },
      data: {
        status,
        takenAt,
        markedById: req.userId,
        selfMarked: input.data.self === true || access.role === "MEMBER",
        ...(input.data.note ? { note: input.data.note } : {}),
      },
    });
    if (count === 0 || !decrementRefill) return;
    const refill = await tx.refill.findUnique({ where: { medicationId: dose.schedule.medicationId } });
    if (refill) {
      await tx.refill.update({
        where: { medicationId: refill.medicationId },
        data: { pillsRemaining: Math.max(0, refill.pillsRemaining - dose.schedule.quantity) },
      });
    }
  });
  res.status(204).end();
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
  selfMarked: boolean;
  note: string | null;
  markedBy: { name: string } | null;
  schedule: { medicationId: string; quantity: number; medication: { name: string; strength: string | null; form: string | null; instructions: string | null } };
};

function toDoseDto(d: DoseRow): DoseDto {
  return {
    id: d.id,
    medicationId: d.schedule.medicationId,
    medicationName: d.schedule.medication.name,
    strength: d.schedule.medication.strength,
    form: d.schedule.medication.form,
    instructions: d.schedule.medication.instructions,
    dueAt: d.dueAt.toISOString(),
    status: d.status,
    takenAt: d.takenAt?.toISOString() ?? null,
    quantity: d.schedule.quantity,
    ...markFields(d),
  };
}
