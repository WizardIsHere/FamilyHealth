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

// Push payloads travel through Expo's servers, so they carry NO names or drug names:
// the message says something needs attention, the app (behind login) says what.
async function sendExpoPush(tokens: string[], title: string, body: string) {
  const unique = [...new Set(tokens)];
  for (let i = 0; i < unique.length; i += 100) {
    const chunk = unique.slice(i, i + 100);
    try {
      const res = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(chunk.map((to) => ({ to, title, body }))),
        signal: AbortSignal.timeout(10_000),
      });
      const json = (await res.json().catch(() => null)) as { data?: { status: string; details?: { error?: string } }[] } | null;
      // Drop tokens Expo says are dead so they aren't retried forever.
      const dead = chunk.filter((_, idx) => json?.data?.[idx]?.details?.error === "DeviceNotRegistered");
      if (dead.length) await prisma.pushToken.deleteMany({ where: { expoToken: { in: dead } } });
    } catch (err) {
      console.error("expo push failed", err); // best-effort, no retry queue
    }
  }
}

async function caregiverTokensByFamily(familyIds: string[]) {
  const caregivers = await prisma.membership.findMany({
    where: { familyId: { in: familyIds }, role: { in: ["ADMIN", "CAREGIVER"] } },
    include: { user: { include: { pushTokens: true } } },
  });
  const map = new Map<string, string[]>();
  for (const c of caregivers) {
    const tokens = c.user?.pushTokens.map((t) => t.expoToken) ?? [];
    map.set(c.familyId, [...(map.get(c.familyId) ?? []), ...tokens]);
  }
  return map;
}

/** Pushes the family's admins and caregivers, leaving out whoever caused it. */
export async function pushToFamilyCaregivers(familyId: string, title: string, body: string, exceptUserId?: string) {
  const caregivers = await prisma.membership.findMany({
    where: { familyId, role: { in: ["ADMIN", "CAREGIVER"] }, userId: exceptUserId ? { not: exceptUserId } : undefined },
    include: { user: { include: { pushTokens: true } } },
  });
  await sendExpoPush(caregivers.flatMap((c) => c.user?.pushTokens.map((t) => t.expoToken) ?? []), title, body);
}

const APPOINTMENT_NOTICE_MS = 24 * 3600 * 1000;

// The day before an appointment, once: to the family's caregivers and to the person's
// own login. Moving the appointment clears remindedAt, so the new time gets one too.
export async function runAppointmentCheck() {
  const now = new Date();
  const where = { remindedAt: null, startsAt: { gt: now, lt: new Date(now.getTime() + APPOINTMENT_NOTICE_MS) } };
  const due = await prisma.appointment.findMany({ where, include: { member: { select: { familyId: true, membership: { include: { user: { include: { pushTokens: true } } } } } } } });
  if (due.length === 0) return;
  const { count } = await prisma.appointment.updateMany({ where: { ...where, id: { in: due.map((a) => a.id) } }, data: { remindedAt: now } });
  if (count === 0) return;

  const byFamily = await caregiverTokensByFamily([...new Set(due.map((a) => a.member.familyId))]);
  for (const a of due) {
    const own = a.member.membership?.user?.pushTokens.map((t) => t.expoToken) ?? [];
    const hours = Math.round((a.startsAt.getTime() - now.getTime()) / 3600_000);
    await sendExpoPush(
      [...(byFamily.get(a.member.familyId) ?? []), ...own],
      hours <= 12 ? "Doctor's appointment soon" : "Doctor's appointment tomorrow",
      "Open FamilyHealth to see who, when and where."
    );
  }
}

let running = false;
// Materializes/flags doses, then pushes caregivers about newly MISSED doses. Rows are
// claimed (notifiedAt set) BEFORE sending so overlapping runs can't double-notify.
export async function runDoseCheck() {
  if (running) return;
  running = true;
  try {
    const members = await prisma.medication.findMany({
      where: { active: true },
      select: { memberId: true },
      distinct: ["memberId"],
    });
    for (const { memberId } of members) {
      await materializeAndFlagDoses(memberId);

      const claimAt = new Date();
      const { count } = await prisma.doseLog.updateMany({
        where: { schedule: { medication: { memberId } }, status: "MISSED", notifiedAt: null },
        data: { notifiedAt: claimAt },
      });
      if (count === 0) continue;

      const member = await prisma.memberProfile.findUniqueOrThrow({ where: { id: memberId }, select: { familyId: true } });
      const tokens = (await caregiverTokensByFamily([member.familyId])).get(member.familyId) ?? [];
      await sendExpoPush(
        tokens,
        "Missed dose",
        count === 1 ? "A dose was missed. Open FamilyHealth to see details." : `${count} doses were missed. Open FamilyHealth to see details.`
      );
    }
    await runRefillCheck();
  } finally {
    running = false;
  }
}

const REFILL_DAYS_THRESHOLD = 5;

// Pushes caregivers once when a medication has <= 5 days of supply left. Re-armed when
// pills are topped up (PATCH /medications/:id clears notifiedAt).
export async function runRefillCheck() {
  const refills = await prisma.refill.findMany({
    where: { notifiedAt: null, medication: { active: true } },
    include: { medication: { include: { schedules: true, member: { select: { familyId: true } } } } },
  });
  const low = refills.filter((r) => {
    const perDay = r.medication.schedules.reduce((sum, s) => sum + s.timesOfDay.length * s.quantity, 0);
    return perDay > 0 && r.pillsRemaining <= perDay * REFILL_DAYS_THRESHOLD;
  });
  if (low.length === 0) return;

  const { count } = await prisma.refill.updateMany({
    where: { id: { in: low.map((r) => r.id) }, notifiedAt: null },
    data: { notifiedAt: new Date() },
  });
  if (count === 0) return;
  const byFamily = await caregiverTokensByFamily([...new Set(low.map((r) => r.medication.member.familyId))]);
  const perFamily = new Map<string, number>();
  for (const r of low) perFamily.set(r.medication.member.familyId, (perFamily.get(r.medication.member.familyId) ?? 0) + 1);
  for (const [familyId, n] of perFamily) {
    await sendExpoPush(byFamily.get(familyId) ?? [], "Refill needed", `${n} medication${n > 1 ? "s are" : " is"} running low. Open FamilyHealth to see which.`);
  }
}

const VACCINE_REMINDER_WINDOW_MS = 14 * 24 * 3600 * 1000;

// Pushes caregivers once per vaccination that's due within 14 days or already overdue.
export async function runVaccineCheck() {
  const where = { status: "UPCOMING" as const, notifiedAt: null, dueDate: { lt: new Date(Date.now() + VACCINE_REMINDER_WINDOW_MS) } };
  const due = await prisma.vaccination.findMany({ where, include: { member: { select: { familyId: true } } } });
  if (due.length === 0) return;
  const { count } = await prisma.vaccination.updateMany({
    where: { ...where, id: { in: due.map((v) => v.id) } },
    data: { notifiedAt: new Date() },
  });
  if (count === 0) return;

  const byFamily = await caregiverTokensByFamily([...new Set(due.map((v) => v.member.familyId))]);
  const perFamily = new Map<string, { n: number; overdue: boolean }>();
  for (const v of due) {
    const cur = perFamily.get(v.member.familyId) ?? { n: 0, overdue: false };
    perFamily.set(v.member.familyId, { n: cur.n + 1, overdue: cur.overdue || v.dueDate < new Date() });
  }
  for (const [familyId, { n, overdue }] of perFamily) {
    await sendExpoPush(
      byFamily.get(familyId) ?? [],
      overdue ? "Vaccine overdue" : "Vaccine due soon",
      `${n} vaccination${n > 1 ? "s need" : " needs"} attention. Open FamilyHealth to see details.`
    );
  }
}
