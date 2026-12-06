import { Router } from "express";
import { CreateAppointmentInput, UpdateAppointmentInput, type AppointmentDto } from "@familyhealth/shared";
import { prisma } from "./db.js";
import { checkMemberAccess, requireAuth, requireMemberRole } from "./middleware.js";
import { localDateString } from "./lib/time.js";

export const appointmentsRouter = Router();
appointmentsRouter.use(requireAuth);

type AppointmentRow = {
  id: string;
  memberId: string;
  doctor: string;
  purpose: string | null;
  place: string | null;
  startsAt: Date;
  notes: string | null;
  member: { name: string; timezone: string };
};

export function toAppointmentDto(a: AppointmentRow): AppointmentDto {
  return {
    id: a.id,
    memberId: a.memberId,
    memberName: a.member.name,
    doctor: a.doctor,
    purpose: a.purpose,
    place: a.place,
    startsAt: a.startsAt.toISOString(),
    date: localDateString(a.startsAt, a.member.timezone),
    notes: a.notes,
  };
}

export const appointmentInclude = { member: { select: { name: true, timezone: true } } } as const;

// Everything for one person, soonest first. The app splits coming up from past visits.
appointmentsRouter.get("/members/:memberId/appointments", requireMemberRole("ADMIN", "CAREGIVER", "MEMBER"), async (req, res) => {
  const rows = await prisma.appointment.findMany({
    where: { memberId: String(req.params.memberId) },
    include: appointmentInclude,
    orderBy: { startsAt: "asc" },
  });
  res.json(rows.map(toAppointmentDto));
});

appointmentsRouter.post("/members/:memberId/appointments", requireMemberRole("ADMIN", "CAREGIVER"), async (req, res) => {
  const input = CreateAppointmentInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: input.error.issues[0]?.message ?? "Check the details and try again" });
  const { doctor, purpose, place, startsAt, notes } = input.data;
  const created = await prisma.appointment.create({
    data: {
      memberId: String(req.params.memberId),
      doctor,
      purpose: purpose || null,
      place: place || null,
      startsAt: new Date(startsAt),
      notes: notes || null,
      createdById: req.userId,
    },
    include: appointmentInclude,
  });
  res.status(201).json(toAppointmentDto(created));
});

async function editable(userId: string, id: string) {
  const appt = await prisma.appointment.findUnique({ where: { id } });
  if (!appt) return { ok: false as const, status: 404 as const, error: "Appointment not found" };
  const access = await checkMemberAccess(userId, appt.memberId, ["ADMIN", "CAREGIVER"]);
  return access.ok ? { ok: true as const, appt } : access;
}

appointmentsRouter.patch("/appointments/:id", async (req, res) => {
  const found = await editable(req.userId, String(req.params.id));
  if (!found.ok) return res.status(found.status).json({ error: found.error });
  const input = UpdateAppointmentInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: input.error.issues[0]?.message ?? "Check the details and try again" });
  const { startsAt, purpose, place, notes, doctor } = input.data;
  const moved = startsAt !== undefined && new Date(startsAt).getTime() !== found.appt.startsAt.getTime();
  const updated = await prisma.appointment.update({
    where: { id: found.appt.id },
    data: {
      doctor,
      purpose: purpose === undefined ? undefined : purpose || null,
      place: place === undefined ? undefined : place || null,
      notes: notes === undefined ? undefined : notes || null,
      ...(moved ? { startsAt: new Date(startsAt), remindedAt: null } : {}), // a new time earns a new reminder
    },
    include: appointmentInclude,
  });
  res.json(toAppointmentDto(updated));
});

appointmentsRouter.delete("/appointments/:id", async (req, res) => {
  const found = await editable(req.userId, String(req.params.id));
  if (!found.ok) return res.status(found.status).json({ error: found.error });
  await prisma.appointment.delete({ where: { id: found.appt.id } });
  res.sendStatus(204);
});
