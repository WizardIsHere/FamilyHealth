import { Router } from "express";
import { CreateReadingInput, readingFlag, type ReadingDto } from "@familyhealth/shared";
import { prisma } from "./db.js";
import { checkMemberAccess, requireAuth, requireMemberRole } from "./middleware.js";
import { pushToFamilyCaregivers } from "./notifications.js";

export const readingsRouter = Router();
readingsRouter.use(requireAuth);

const DAY_MS = 24 * 3600 * 1000;
const MAX_DAYS = 400;

type ReadingRow = {
  id: string;
  memberId: string;
  kind: "BP" | "SUGAR";
  systolic: number | null;
  diastolic: number | null;
  pulse: number | null;
  sugar: number | null;
  context: "FASTING" | "AFTER_MEAL" | "RANDOM" | null;
  takenAt: Date;
  note: string | null;
  selfRecorded: boolean;
  recordedBy: { name: string } | null;
};

export function toReadingDto(r: ReadingRow): ReadingDto {
  return {
    id: r.id,
    memberId: r.memberId,
    kind: r.kind,
    systolic: r.systolic,
    diastolic: r.diastolic,
    pulse: r.pulse,
    sugar: r.sugar,
    context: r.context,
    takenAt: r.takenAt.toISOString(),
    note: r.note,
    recordedBy: r.selfRecorded || !r.recordedBy ? null : r.recordedBy.name.split(" ")[0],
    flag: readingFlag(r),
  };
}

const include = { recordedBy: { select: { name: true } } } as const;

// One person's readings, newest first: ?kind=BP|SUGAR, ?days=90 (up to 400).
readingsRouter.get("/members/:memberId/readings", requireMemberRole("ADMIN", "CAREGIVER", "MEMBER"), async (req, res) => {
  const kind = req.query.kind === "BP" || req.query.kind === "SUGAR" ? req.query.kind : undefined;
  const days = Math.min(MAX_DAYS, Math.max(1, Number(req.query.days) || 90));
  const rows = await prisma.reading.findMany({
    where: { memberId: String(req.params.memberId), kind, takenAt: { gte: new Date(Date.now() - days * DAY_MS) } },
    include,
    orderBy: { takenAt: "desc" },
  });
  res.json(rows.map(toReadingDto));
});

readingsRouter.post("/members/:memberId/readings", async (req, res) => {
  const memberId = String(req.params.memberId);
  const access = await checkMemberAccess(req.userId, memberId, ["ADMIN", "CAREGIVER", "MEMBER"]);
  if (!access.ok) return res.status(access.status).json({ error: access.error });
  const input = CreateReadingInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: input.error.issues[0]?.message ?? "Check the numbers and try again" });

  const takenAt = input.data.takenAt ? new Date(input.data.takenAt) : new Date();
  if (takenAt.getTime() > Date.now() + 2 * 60 * 1000) return res.status(400).json({ error: "That time hasn't come yet" });
  if (takenAt.getTime() < Date.now() - MAX_DAYS * DAY_MS) return res.status(400).json({ error: "That is more than a year ago" });

  const d = input.data;
  const created = await prisma.reading.create({
    data: {
      memberId,
      kind: d.kind,
      takenAt,
      note: d.note || null,
      recordedById: req.userId,
      selfRecorded: access.role === "MEMBER" || d.self === true,
      ...(d.kind === "BP" ? { systolic: d.systolic, diastolic: d.diastolic, pulse: d.pulse ?? null } : { sugar: d.sugar, context: d.context }),
    },
    include,
  });
  const dto = toReadingDto(created);

  // A reading in the urgent range tells the rest of the family at once, wherever they are.
  // Recent readings only: a value from last week being written down now is history.
  if ((dto.flag === "VERY_HIGH" || dto.flag === "VERY_LOW") && Date.now() - takenAt.getTime() < 6 * 3600 * 1000) {
    const member = await prisma.memberProfile.findUniqueOrThrow({ where: { id: memberId }, select: { familyId: true } });
    await pushToFamilyCaregivers(member.familyId, "A health reading needs attention", "Open FamilyHealth to see it.", req.userId);
  }
  res.status(201).json(dto);
});

readingsRouter.delete("/readings/:id", async (req, res) => {
  const reading = await prisma.reading.findUnique({ where: { id: String(req.params.id) } });
  if (!reading) return res.status(404).json({ error: "Reading not found" });
  const access = await checkMemberAccess(req.userId, reading.memberId, ["ADMIN", "CAREGIVER", "MEMBER"]);
  if (!access.ok) return res.status(access.status).json({ error: access.error });
  await prisma.reading.delete({ where: { id: reading.id } });
  res.sendStatus(204);
});
