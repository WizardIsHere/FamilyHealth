import { Router } from "express";
import type { VaccinationDto } from "@familyhealth/shared";
import { prisma } from "./db.js";
import { requireAuth, requireMemberRole } from "./middleware.js";

export const vaccinationsRouter = Router();
vaccinationsRouter.use(requireAuth);

// Only children get an auto-generated timeline — the IAP/NIS schedule covers birth to 16y.
const CHILD_CUTOFF_YEARS = 18;

export async function generateVaccinationsForChild(memberId: string, dob: Date) {
  const ageYears = (Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000);
  if (ageYears >= CHILD_CUTOFF_YEARS) return;

  const schedule = await prisma.vaccineSchedule.findMany({ where: { country: "IN" } });
  await prisma.vaccination.createMany({
    data: schedule.map((v) => ({
      memberId,
      vaccineCode: v.code,
      dueDate: new Date(dob.getTime() + v.dueAgeWeeks * 7 * 24 * 3600 * 1000),
    })),
  });
}

vaccinationsRouter.get(
  "/members/:memberId/vaccinations",
  requireMemberRole("ADMIN", "CAREGIVER", "MEMBER"),
  async (req, res) => {
    const rows = await prisma.vaccination.findMany({
      where: { memberId: String(req.params.memberId) },
      orderBy: { dueDate: "asc" },
    });
    const codes = await prisma.vaccineSchedule.findMany({ where: { code: { in: rows.map((r) => r.vaccineCode) } } });
    const nameByCode = new Map(codes.map((c) => [c.code, c.name]));
    res.json(rows.map((r) => toVaccinationDto(r, nameByCode.get(r.vaccineCode) ?? r.vaccineCode)));
  }
);

vaccinationsRouter.patch("/vaccinations/:id", async (req, res) => {
  const vax = await prisma.vaccination.findUnique({ where: { id: String(req.params.id) }, include: { member: true } });
  if (!vax) return res.status(404).json({ error: "Vaccination not found" });
  const membership = await prisma.membership.findUnique({
    where: { userId_familyId: { userId: req.userId, familyId: vax.member.familyId } },
  });
  if (!membership || !["ADMIN", "CAREGIVER"].includes(membership.role))
    return res.status(403).json({ error: "You don't have access to this family" });

  // Optional { givenDate: "YYYY-MM-DD" } for a dose given earlier; never in the future.
  const raw = typeof req.body?.givenDate === "string" ? req.body.givenDate : null;
  const givenDate = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00Z`) : new Date();
  if (Number.isNaN(givenDate.getTime()) || givenDate.getTime() > Date.now() + 24 * 3600 * 1000)
    return res.status(400).json({ error: "Choose a date that is not in the future" });
  const updated = await prisma.vaccination.update({
    where: { id: vax.id },
    data: { status: "GIVEN", givenDate },
  });
  const code = await prisma.vaccineSchedule.findUnique({ where: { code: updated.vaccineCode } });
  res.json(toVaccinationDto(updated, code?.name ?? updated.vaccineCode));
});

type VaxRow = {
  id: string;
  memberId: string;
  vaccineCode: string;
  dueDate: Date;
  givenDate: Date | null;
  status: "UPCOMING" | "GIVEN";
};

function toVaccinationDto(v: VaxRow, vaccineName: string): VaccinationDto {
  return {
    id: v.id,
    memberId: v.memberId,
    vaccineCode: v.vaccineCode,
    vaccineName,
    dueDate: v.dueDate.toISOString().slice(0, 10),
    givenDate: v.givenDate?.toISOString().slice(0, 10) ?? null,
    status: v.status,
    overdue: v.status === "UPCOMING" && v.dueDate < new Date(),
  };
}
