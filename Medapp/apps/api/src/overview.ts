import { Router } from "express";
import type {
  AdherenceDayDto,
  AdherenceDto,
  AlertDto,
  AppointmentDto,
  DoseDto,
  MemberSummaryDto,
  OverviewDoseDto,
  OverviewDto,
  Severity,
  StockDto,
} from "@familyhealth/shared";
import { prisma } from "./db.js";
import { requireAuth, requireMemberRole, READERS } from "./middleware.js";
import { markFields, materializeAndFlagDoses } from "./medications.js";
import { toReadingDto } from "./readings.js";
import { appointmentInclude, toAppointmentDto } from "./appointments.js";
import { localDateString, zonedDate, zonedToUtc } from "./lib/time.js";

export const overviewRouter = Router();
overviewRouter.use(requireAuth);

const DEFAULT_TZ = "Asia/Kolkata";
const REFILL_DAYS = 5;
const VACCINE_WINDOW_DAYS = 14;
const LAB_LOOKBACK_DAYS = 30;
const READING_LOOKBACK_DAYS = 3;
const READING_NAMES = { BP: "blood pressure", SUGAR: "blood sugar" } as const;
const FLAG_WORDS = { VERY_HIGH: "very high", HIGH: "high", LOW: "low", VERY_LOW: "very low" } as const;
const SUGAR_WHEN = { FASTING: "fasting", AFTER_MEAL: "after a meal", RANDOM: "" } as const;
const DAY_MS = 24 * 3600 * 1000;

export { localDateString };

function parseDate(s: unknown): { y: number; m: number; d: number } | null {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (probe.getUTCMonth() !== m - 1) return null;
  return { y, m, d };
}

/**
 * Doses for one member on one local calendar day. Past and near days come from
 * DoseLog rows; days beyond the materialized window are projected from the
 * schedule as `planned` (read-only) so the date strip can look ahead.
 */
export async function dosesForDay(
  memberId: string,
  tz: string,
  day: { y: number; m: number; d: number }
): Promise<DoseDto[]> {
  const start = zonedToUtc(day.y, day.m, day.d, 0, 0, tz);
  const end = zonedToUtc(day.y, day.m, day.d + 1, 0, 0, tz);

  const logs = await prisma.doseLog.findMany({
    where: { schedule: { medication: { memberId } }, dueAt: { gte: start, lt: end } },
    include: { schedule: { include: { medication: true } }, markedBy: { select: { name: true } } },
    orderBy: { dueAt: "asc" },
  });
  const dtos: DoseDto[] = logs.map((l) => ({
    ...markFields(l),
    id: l.id,
    medicationId: l.schedule.medicationId,
    medicationName: l.schedule.medication.name,
    strength: l.schedule.medication.strength,
    form: l.schedule.medication.form,
    instructions: l.schedule.medication.instructions,
    dueAt: l.dueAt.toISOString(),
    status: l.status,
    takenAt: l.takenAt?.toISOString() ?? null,
    quantity: l.schedule.quantity,
  }));

  // Future day with nothing materialized yet: project from active schedules.
  if (dtos.length === 0 && start.getTime() > Date.now()) {
    const dow = zonedDate(new Date(start.getTime() + 12 * 3600 * 1000), tz).dow;
    const schedules = await prisma.doseSchedule.findMany({
      where: { medication: { memberId, active: true, startDate: { lt: end } } },
      include: { medication: true },
    });
    for (const s of schedules) {
      if (s.medication.endDate && s.medication.endDate < start) continue;
      if (s.daysOfWeek.length > 0 && !s.daysOfWeek.includes(dow)) continue;
      for (const time of s.timesOfDay) {
        const [h, min] = time.split(":").map(Number);
        const dueAt = zonedToUtc(day.y, day.m, day.d, h, min, tz);
        dtos.push({
          id: `planned:${s.id}:${dueAt.getTime()}`,
          medicationId: s.medicationId,
          medicationName: s.medication.name,
          strength: s.medication.strength,
          form: s.medication.form,
          instructions: s.medication.instructions,
          dueAt: dueAt.toISOString(),
          status: "PENDING",
          takenAt: null,
          quantity: s.quantity,
          planned: true,
        });
      }
    }
    dtos.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  }
  return dtos;
}

// One member's doses for any day (Member Mode and the member screen's date strip).
overviewRouter.get(
  "/members/:memberId/doses",
  requireMemberRole(...READERS),
  async (req, res) => {
    const memberId = String(req.params.memberId);
    const member = await prisma.memberProfile.findUniqueOrThrow({ where: { id: memberId } });
    await materializeAndFlagDoses(memberId);
    const day = parseDate(req.query.date) ?? parseDate(localDateString(new Date(), member.timezone))!;
    res.json(await dosesForDay(memberId, member.timezone, day));
  }
);

// A month of one member's doses, counted per local day: the adherence calendar.
overviewRouter.get(
  "/members/:memberId/adherence",
  requireMemberRole(...READERS),
  async (req, res) => {
    const memberId = String(req.params.memberId);
    const member = await prisma.memberProfile.findUniqueOrThrow({ where: { id: memberId } });
    await materializeAndFlagDoses(memberId);
    const today = localDateString(new Date(), member.timezone);
    const asked = typeof req.query.month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(req.query.month) ? req.query.month : today.slice(0, 7);
    const [y, m] = asked.split("-").map(Number);

    const logs = await prisma.doseLog.findMany({
      where: {
        schedule: { medication: { memberId } },
        dueAt: { gte: zonedToUtc(y, m, 1, 0, 0, member.timezone), lt: zonedToUtc(y, m + 1, 1, 0, 0, member.timezone) },
      },
      select: { dueAt: true, status: true },
    });
    const byDay = new Map<string, AdherenceDayDto>();
    for (const l of logs) {
      const date = localDateString(l.dueAt, member.timezone);
      if (date > today) continue;
      const day = byDay.get(date) ?? { date, total: 0, taken: 0, missed: 0, skipped: 0 };
      day.total++;
      if (l.status === "TAKEN") day.taken++;
      else if (l.status === "MISSED") day.missed++;
      else if (l.status === "SKIPPED") day.skipped++;
      byDay.set(date, day);
    }
    const body: AdherenceDto = { month: asked, today, days: [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)) };
    res.json(body);
  }
);

// Caregiver home: every member the caller can see, their doses for one day,
// and everything that needs attention right now.
overviewRouter.get("/overview", async (req, res) => {
  const memberships = await prisma.membership.findMany({
    where: { userId: req.userId },
    include: { family: { include: { members: { orderBy: { id: "asc" } } } } },
  });

  const visible = memberships.flatMap((m) =>
    m.family.members
      .filter((p) => m.role !== "MEMBER" || p.id === m.memberProfileId)
      .map((p) => ({ profile: p, familyName: m.family.name, role: m.role }))
  );

  const tz = visible[0]?.profile.timezone ?? DEFAULT_TZ;
  const today = localDateString(new Date(), tz);
  const requested = parseDate(req.query.date);
  const date = requested ? (req.query.date as string) : today;
  const day = requested ?? parseDate(today)!;

  const doses: OverviewDoseDto[] = [];
  const alerts: AlertDto[] = [];
  const stock: StockDto[] = [];
  const members: MemberSummaryDto[] = [];
  const now = new Date();

  for (const { profile, familyName, role } of visible) {
    await materializeAndFlagDoses(profile.id);

    const dayDoses = await dosesForDay(profile.id, profile.timezone, day);
    doses.push(...dayDoses.map((d) => ({ ...d, memberId: profile.id, memberName: profile.name })));

    const todayDoses =
      date === today ? dayDoses : await dosesForDay(profile.id, profile.timezone, parseDate(today)!);
    for (const d of todayDoses.filter((x) => x.status === "MISSED")) {
      alerts.push({
        id: `missed:${d.id}`,
        kind: "MISSED_DOSE",
        severity: "red",
        memberId: profile.id,
        memberName: profile.name,
        title: `${profile.name} missed ${d.medicationName}${d.strength ? ` ${d.strength}` : ""}`,
        detail: `Was due at ${new Date(d.dueAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: profile.timezone })}`,
        targetId: d.id,
      });
    }

    const meds = await prisma.medication.findMany({
      where: { memberId: profile.id, active: true },
      include: { schedules: true, refill: true },
    });
    for (const med of meds) {
      if (!med.refill) continue;
      const perDay = med.schedules.reduce((sum, s) => {
        const daysPerWeek = s.daysOfWeek.length || 7;
        return sum + (s.timesOfDay.length * s.quantity * daysPerWeek) / 7;
      }, 0);
      const daysLeft = perDay > 0 ? Math.floor(med.refill.pillsRemaining / perDay) : null;
      stock.push({
        medicationId: med.id,
        memberId: profile.id,
        memberName: profile.name,
        name: med.name,
        strength: med.strength,
        pillsRemaining: med.refill.pillsRemaining,
        perDay: Math.round(perDay * 10) / 10,
        daysLeft,
      });
      if (daysLeft !== null && daysLeft <= REFILL_DAYS) {
        alerts.push({
          id: `refill:${med.id}`,
          kind: "REFILL_LOW",
          severity: daysLeft <= 1 ? "red" : "amber",
          memberId: profile.id,
          memberName: profile.name,
          title: `${profile.name}'s ${med.name} is running low`,
          detail: `${med.refill.pillsRemaining} left, about ${daysLeft} ${daysLeft === 1 ? "day" : "days"}`,
          targetId: med.id,
        });
      }
    }

    const vax = await prisma.vaccination.findMany({
      where: { memberId: profile.id, status: "UPCOMING", dueDate: { lt: new Date(now.getTime() + VACCINE_WINDOW_DAYS * DAY_MS) } },
      orderBy: { dueDate: "asc" },
    });
    if (vax.length) {
      const names = new Map(
        (await prisma.vaccineSchedule.findMany({ where: { code: { in: vax.map((v) => v.vaccineCode) } } })).map((c) => [c.code, c.name])
      );
      for (const v of vax) {
        const overdue = v.dueDate < now;
        alerts.push({
          id: `vax:${v.id}`,
          kind: overdue ? "VACCINE_OVERDUE" : "VACCINE_DUE",
          severity: overdue ? "red" : "amber",
          memberId: profile.id,
          memberName: profile.name,
          title: `${profile.name}: ${names.get(v.vaccineCode) ?? v.vaccineCode}`,
          detail: `${overdue ? "Overdue since" : "Due"} ${v.dueDate.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: profile.timezone })}`,
          targetId: v.id,
        });
      }
    }

    const reports = await prisma.labReport.findMany({
      where: { memberId: profile.id, status: "READY", createdAt: { gt: new Date(now.getTime() - LAB_LOOKBACK_DAYS * DAY_MS) } },
      include: { results: { select: { flag: true, testName: true } } },
      orderBy: { createdAt: "desc" },
      take: 1,
    });
    for (const r of reports) {
      const critical = r.results.filter((x) => x.flag === "CRITICAL").length;
      const outOfRange = r.results.filter((x) => x.flag === "HIGH" || x.flag === "LOW").length;
      if (critical + outOfRange === 0) continue;
      const flagged = [...r.results.filter((x) => x.flag === "CRITICAL"), ...r.results.filter((x) => x.flag === "HIGH" || x.flag === "LOW")];
      alerts.push({
        id: `lab:${r.id}`,
        kind: "LAB_FLAG",
        severity: critical ? "red" : "amber",
        memberId: profile.id,
        memberName: profile.name,
        title: critical
          ? `${profile.name}'s lab report has a critical value`
          : `${profile.name}'s lab report has values outside range`,
        detail: flagged
          .slice(0, 3)
          .map((x) => `${x.testName} ${x.flag.toLowerCase()}`)
          .join(", ")
          .concat(flagged.length > 3 ? `, and ${flagged.length - 3} more` : ""),
        targetId: r.id,
      });
    }

    // The latest reading of each kind, if it's recent and outside the usual range.
    for (const kind of ["BP", "SUGAR"] as const) {
      const last = await prisma.reading.findFirst({
        where: { memberId: profile.id, kind, takenAt: { gt: new Date(now.getTime() - READING_LOOKBACK_DAYS * DAY_MS) } },
        include: { recordedBy: { select: { name: true } } },
        orderBy: { takenAt: "desc" },
      });
      if (!last) continue;
      const r = toReadingDto(last);
      if (r.flag === "NORMAL") continue;
      const value = kind === "BP" ? `${r.systolic}/${r.diastolic}` : `${r.sugar} mg/dL${r.context && SUGAR_WHEN[r.context] ? ` ${SUGAR_WHEN[r.context]}` : ""}`;
      const when = last.takenAt.toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: profile.timezone });
      alerts.push({
        id: `reading:${last.id}`,
        kind: "READING",
        severity: r.flag === "VERY_HIGH" || r.flag === "VERY_LOW" ? "red" : "amber",
        memberId: profile.id,
        memberName: profile.name,
        title: `${profile.name}'s ${READING_NAMES[kind]} was ${FLAG_WORDS[r.flag]}`,
        detail: `${value}, ${when}`,
        targetId: kind,
      });
    }

    const mine = alerts.filter((a) => a.memberId === profile.id);
    const status: Severity = mine.some((a) => a.severity === "red") ? "red" : mine.length ? "amber" : "green";
    members.push({
      id: profile.id,
      familyId: profile.familyId,
      familyName,
      role,
      name: profile.name,
      dob: profile.dob.toISOString().slice(0, 10),
      sex: profile.sex,
      relation: profile.relation,
      isManaged: profile.isManaged,
      timezone: profile.timezone,
      avatarStyle: profile.avatarStyle,
      language: profile.language === "hi" ? "hi" : "en",
      status,
      dosesToday: {
        total: todayDoses.length,
        taken: todayDoses.filter((d) => d.status === "TAKEN").length,
        missed: todayDoses.filter((d) => d.status === "MISSED").length,
      },
    });
  }

  // A week either side of the day in view, and three weeks ahead: the date strip's dots
  // and the "coming up" list both come from this.
  const from = zonedToUtc(day.y, day.m, day.d - 7, 0, 0, tz);
  const appointments: AppointmentDto[] = (
    await prisma.appointment.findMany({
      where: { memberId: { in: visible.map((v) => v.profile.id) }, startsAt: { gte: from, lt: new Date(from.getTime() + 29 * DAY_MS) } },
      include: appointmentInclude,
      orderBy: { startsAt: "asc" },
    })
  ).map(toAppointmentDto);

  doses.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  alerts.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "red" ? -1 : 1));
  const body: OverviewDto = { date, today, members, doses, alerts, stock, appointments };
  res.json(body);
});
