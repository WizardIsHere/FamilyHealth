import { Router } from "express";
import { randomBytes } from "node:crypto";
import { CreateFamilyInput, CreateMemberInput } from "@familyhealth/shared";
import { prisma } from "./db.js";
import { requireAuth, requireFamilyRole } from "./middleware.js";
import { generateVaccinationsForChild } from "./vaccinations.js";

export const familiesRouter = Router();
familiesRouter.use(requireAuth);

familiesRouter.get("/", async (req, res) => {
  const memberships = await prisma.membership.findMany({
    where: { userId: req.userId },
    include: { family: { include: { members: true } } },
  });
  res.json(
    memberships.map((m) => ({
      id: m.family.id,
      name: m.family.name,
      role: m.role,
      members: m.family.members.map(toMemberDto),
    }))
  );
});

familiesRouter.post("/", async (req, res) => {
  const input = CreateFamilyInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });
  const family = await prisma.family.create({
    data: {
      name: input.data.name,
      createdBy: req.userId,
      memberships: { create: { userId: req.userId, role: "ADMIN" } },
    },
  });
  res.status(201).json({ id: family.id, name: family.name, role: "ADMIN", members: [] });
});

familiesRouter.get("/:familyId/members", requireFamilyRole("ADMIN", "CAREGIVER"), async (req, res) => {
  const members = await prisma.memberProfile.findMany({ where: { familyId: String(req.params.familyId) } });
  res.json(members.map(toMemberDto));
});

familiesRouter.post("/:familyId/members", requireFamilyRole("ADMIN"), async (req, res) => {
  const input = CreateMemberInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });
  const dob = new Date(input.data.dob);
  const member = await prisma.memberProfile.create({
    data: {
      familyId: String(req.params.familyId),
      name: input.data.name,
      dob,
      sex: input.data.sex,
      relation: input.data.relation,
    },
  });
  await generateVaccinationsForChild(member.id, dob);
  res.status(201).json(toMemberDto(member));
});

familiesRouter.post("/:familyId/invites", requireFamilyRole("ADMIN"), async (req, res) => {
  const invite = await prisma.invite.create({
    data: {
      familyId: String(req.params.familyId),
      code: randomBytes(4).toString("hex").toUpperCase(),
      expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
    },
  });
  res.status(201).json({ code: invite.code, expiresAt: invite.expiresAt });
});

export const invitesRouter = Router();
invitesRouter.use(requireAuth);

invitesRouter.post("/:code/accept", async (req, res) => {
  const invite = await prisma.invite.findUnique({ where: { code: String(req.params.code).toUpperCase() } });
  if (!invite || invite.usedBy || invite.expiresAt < new Date())
    return res.status(404).json({ error: "Invite code is invalid or expired" });
  const existing = await prisma.membership.findUnique({
    where: { userId_familyId: { userId: req.userId, familyId: invite.familyId } },
  });
  if (existing) return res.status(409).json({ error: "You're already in this family" });
  await prisma.$transaction([
    prisma.membership.create({
      data: { userId: req.userId, familyId: invite.familyId, role: invite.role },
    }),
    prisma.invite.update({ where: { id: invite.id }, data: { usedBy: req.userId } }),
  ]);
  res.json({ familyId: invite.familyId, role: invite.role });
});

type MemberRow = {
  id: string;
  familyId: string;
  name: string;
  dob: Date;
  sex: string;
  relation: string;
  isManaged: boolean;
};

function toMemberDto(m: MemberRow) {
  return {
    id: m.id,
    familyId: m.familyId,
    name: m.name,
    dob: m.dob.toISOString().slice(0, 10),
    sex: m.sex,
    relation: m.relation,
    isManaged: m.isManaged,
  };
}
