import { Router } from "express";
import { RegisterPushTokenInput } from "@familyhealth/shared";
import { prisma } from "./db.js";
import { requireAuth } from "./middleware.js";
import { materializeAndFlagDoses } from "./medications.js";

export const pushTokensRouter = Router();
pushTokensRouter.use(requireAuth);

pushTokensRouter.post("/", async (req, res) => {
  const input = RegisterPushTokenInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });
  await prisma.pushToken.upsert({
    where: { expoToken: input.data.expoToken },
    create: { userId: req.userId, expoToken: input.data.expoToken },
    update: { userId: req.userId },
  });
  res.status(204).end();
});

async function sendExpoPush(tokens: string[], title: string, body: string) {
  if (tokens.length === 0) return;
  await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(tokens.map((to) => ({ to, title, body }))),
  }).catch(() => {
    // ponytail: best-effort push, no retry queue — a dropped notification isn't fatal
  });
}

// Materializes/flags today's doses for every member with active medications, then
// pushes caregivers about any dose that just became MISSED (notifiedAt still null).
export async function runDoseCheck() {
  const members = await prisma.medication.findMany({
    where: { active: true },
    select: { memberId: true },
    distinct: ["memberId"],
  });

  for (const { memberId } of members) {
    await materializeAndFlagDoses(memberId);

    const newlyMissed = await prisma.doseLog.findMany({
      where: { schedule: { medication: { memberId } }, status: "MISSED", notifiedAt: null },
      include: { schedule: { include: { medication: { include: { member: true } } } } },
    });
    if (newlyMissed.length === 0) continue;

    const caregivers = await prisma.membership.findMany({
      where: { familyId: newlyMissed[0].schedule.medication.member.familyId, role: { in: ["ADMIN", "CAREGIVER"] } },
      include: { user: { include: { pushTokens: true } } },
    });
    const tokens = caregivers.flatMap((m) => m.user?.pushTokens.map((t) => t.expoToken) ?? []);

    for (const dose of newlyMissed) {
      await sendExpoPush(
        tokens,
        "Missed dose",
        `${dose.schedule.medication.member.name} missed ${dose.schedule.medication.name} (${new Date(dose.dueAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })})`
      );
    }
    await prisma.doseLog.updateMany({
      where: { id: { in: newlyMissed.map((d) => d.id) } },
      data: { notifiedAt: new Date() },
    });
  }
}

const VACCINE_REMINDER_WINDOW_MS = 14 * 24 * 3600 * 1000;

// Pushes caregivers once per vaccination that's due within 14 days or already overdue
// (notifiedAt still null covers both — never re-sent once flagged).
export async function runVaccineCheck() {
  const due = await prisma.vaccination.findMany({
    where: { status: "UPCOMING", notifiedAt: null, dueDate: { lt: new Date(Date.now() + VACCINE_REMINDER_WINDOW_MS) } },
    include: { member: true },
  });
  if (due.length === 0) return;

  const codes = await prisma.vaccineSchedule.findMany({ where: { code: { in: due.map((v) => v.vaccineCode) } } });
  const nameByCode = new Map(codes.map((c) => [c.code, c.name]));

  const familyIds = [...new Set(due.map((v) => v.member.familyId))];
  const caregivers = await prisma.membership.findMany({
    where: { familyId: { in: familyIds }, role: { in: ["ADMIN", "CAREGIVER"] } },
    include: { user: { include: { pushTokens: true } } },
  });
  const tokensByFamily = new Map<string, string[]>();
  for (const c of caregivers) {
    const tokens = c.user?.pushTokens.map((t) => t.expoToken) ?? [];
    tokensByFamily.set(c.familyId, [...(tokensByFamily.get(c.familyId) ?? []), ...tokens]);
  }

  for (const v of due) {
    const overdue = v.dueDate < new Date();
    await sendExpoPush(
      tokensByFamily.get(v.member.familyId) ?? [],
      overdue ? "Vaccine overdue" : "Vaccine due soon",
      `${v.member.name}: ${nameByCode.get(v.vaccineCode) ?? v.vaccineCode} due ${v.dueDate.toISOString().slice(0, 10)}`
    );
  }
  await prisma.vaccination.updateMany({ where: { id: { in: due.map((v) => v.id) } }, data: { notifiedAt: new Date() } });
}
