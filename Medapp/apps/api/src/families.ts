import { Router, type Request, type Response } from "express";
import { randomBytes } from "node:crypto";
import { CreateFamilyInput, CreateMemberInput, CreateInviteInput, UpdateMedicalInput, UpdateRoleInput, type PeopleDto, UpdateMemberInput, UpdateLanguageInput, type EmergencyContact, type Lang, type MedicalInfoDto } from "@familyhealth/shared";
import { prisma } from "./db.js";
import { requireAuth, requireFamilyRole, requireMemberRole } from "./middleware.js";
import { generateVaccinationsForChild } from "./vaccinations.js";
import { rateLimit } from "./lib/ratelimit.js";
import { roleChangeProblem } from "./lib/roles.js";
import { isValidTimezone } from "./lib/time.js";

export const familiesRouter = Router();
familiesRouter.use(requireAuth);

familiesRouter.get("/", async (req, res) => {
  const memberships = await prisma.membership.findMany({
    where: { userId: req.userId },
    include: { family: { include: { members: { orderBy: { id: "asc" } } } } },
  });
  // A valid token for a user who no longer exists (the account was deleted, or the demo was
  // reset) is a signed-out session, not an empty family: 401 sends the app to sign in.
  if (memberships.length === 0 && !(await prisma.user.findUnique({ where: { id: req.userId }, select: { id: true } })))
    return res.status(401).json({ error: "Not logged in" });
  res.json(
    memberships.map((m) => ({
      id: m.family.id,
      name: m.family.name,
      role: m.role,
      myMemberId: m.memberProfileId,
      // MEMBER-role users only ever see their own profile.
      members: m.family.members
        .filter((p) => m.role !== "MEMBER" || p.id === m.memberProfileId)
        .map(toMemberDto),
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
  res.status(201).json({ id: family.id, name: family.name, role: "ADMIN", myMemberId: null, members: [] });
});

familiesRouter.get("/:familyId/members", requireFamilyRole("ADMIN", "CAREGIVER"), async (req, res) => {
  const members = await prisma.memberProfile.findMany({ where: { familyId: String(req.params.familyId) }, orderBy: { id: "asc" } });
  res.json(members.map(toMemberDto));
});

familiesRouter.post("/:familyId/members", requireFamilyRole("ADMIN"), async (req, res) => {
  const input = CreateMemberInput.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });
  const dob = new Date(input.data.dob);
  if (input.data.timezone && !isValidTimezone(input.data.timezone))
    return res.status(400).json({ error: "Unknown timezone" });
  const member = await prisma.memberProfile.create({
    data: {
      familyId: String(req.params.familyId),
      name: input.data.name,
      dob,
      sex: input.data.sex,
      relation: input.data.relation,
      avatarStyle: input.data.avatarStyle,
      ...(input.data.timezone ? { timezone: input.data.timezone } : {}),
    },
  });
  await generateVaccinationsForChild(member.id, dob);
  res.status(201).json(toMemberDto(member));
});

familiesRouter.post("/:familyId/invites", requireFamilyRole("ADMIN"), async (req, res) => {
  const input = CreateInviteInput.safeParse(req.body ?? {});
  if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });
  const familyId = String(req.params.familyId);
  if (input.data.memberId) {
    const profile = await prisma.memberProfile.findUnique({
      where: { id: input.data.memberId },
      include: { membership: true },
    });
    if (!profile || profile.familyId !== familyId) return res.status(404).json({ error: "Member not found" });
    if (profile.membership) return res.status(409).json({ error: "This member already has a login linked" });
  }
  const invite = await prisma.invite.create({
    data: {
      familyId,
      // 80 bits: not brute-forceable even before the rate limit.
      code: randomBytes(10).toString("hex").toUpperCase(),
      role: input.data.memberId ? "MEMBER" : (input.data.role ?? "CAREGIVER"),
      memberProfileId: input.data.memberId,
      expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
    },
  });
  res.status(201).json({ code: invite.code, expiresAt: invite.expiresAt });
});

// ---- People with access: the admin sees every login and pending invite, and manages them. ----

familiesRouter.get("/:familyId/people", requireFamilyRole("ADMIN"), async (req, res) => {
  const familyId = String(req.params.familyId);
  const [memberships, invites] = await Promise.all([
    prisma.membership.findMany({ where: { familyId, userId: { not: null } }, include: { user: true, memberProfile: true }, orderBy: { id: "asc" } }),
    prisma.invite.findMany({ where: { familyId, usedBy: null, expiresAt: { gt: new Date() } }, orderBy: { expiresAt: "asc" } }),
  ]);
  const profileNames = new Map((await prisma.memberProfile.findMany({ where: { familyId }, select: { id: true, name: true } })).map((p) => [p.id, p.name]));
  const body: PeopleDto = {
    people: memberships.map((m) => ({
      membershipId: m.id,
      name: m.user!.name,
      email: m.user!.email,
      role: m.role,
      memberName: m.memberProfile?.name ?? null,
      isMe: m.userId === req.userId,
    })),
    invites: invites.map((i) => ({ code: i.code, role: i.role, memberName: i.memberProfileId ? profileNames.get(i.memberProfileId) ?? null : null, expiresAt: i.expiresAt.toISOString() })),
  };
  res.json(body);
});

async function loadTarget(req: Request, res: Response) {
  const familyId = String(req.params.familyId);
  const target = await prisma.membership.findUnique({ where: { id: String(req.params.membershipId) } });
  if (!target || target.familyId !== familyId) {
    res.status(404).json({ error: "Person not found" });
    return null;
  }
  const admins = await prisma.membership.count({ where: { familyId, role: "ADMIN" } });
  return { target, admins, isMe: target.userId === req.userId };
}

familiesRouter.patch("/:familyId/people/:membershipId", requireFamilyRole("ADMIN"), async (req, res) => {
  const input = UpdateRoleInput.safeParse(req.body ?? {});
  if (!input.success) return res.status(400).json({ error: "Choose admin, caregiver or viewer" });
  const loaded = await loadTarget(req, res);
  if (!loaded) return;
  const problem = roleChangeProblem({ target: { role: loaded.target.role, isMe: loaded.isMe }, newRole: input.data.role, admins: loaded.admins });
  if (problem) return res.status(409).json({ error: problem });
  await prisma.membership.update({ where: { id: loaded.target.id }, data: { role: input.data.role } });
  res.status(204).end();
});

// Removing a login takes effect at once: every request checks the membership.
familiesRouter.delete("/:familyId/people/:membershipId", requireFamilyRole("ADMIN"), async (req, res) => {
  const loaded = await loadTarget(req, res);
  if (!loaded) return;
  const problem = roleChangeProblem({ target: { role: loaded.target.role, isMe: loaded.isMe }, remove: true, admins: loaded.admins });
  if (problem) return res.status(409).json({ error: problem });
  await prisma.membership.delete({ where: { id: loaded.target.id } });
  res.status(204).end();
});

familiesRouter.delete("/:familyId/invites/:code", requireFamilyRole("ADMIN"), async (req, res) => {
  const { count } = await prisma.invite.deleteMany({ where: { familyId: String(req.params.familyId), code: String(req.params.code).toUpperCase(), usedBy: null } });
  if (count === 0) return res.status(404).json({ error: "Invite not found" });
  res.status(204).end();
});

// Edit a profile. Only the family's admin changes who someone is.
export const membersRouter = Router();
membersRouter.use(requireAuth);

membersRouter.patch("/:memberId", requireMemberRole("ADMIN"), async (req, res) => {
  const input = UpdateMemberInput.safeParse(req.body ?? {});
  if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });
  const memberId = String(req.params.memberId);
  const before = await prisma.memberProfile.findUniqueOrThrow({ where: { id: memberId } });
  const dob = input.data.dob ? new Date(input.data.dob) : undefined;
  const member = await prisma.memberProfile.update({ where: { id: memberId }, data: { ...input.data, dob } });

  // A corrected birth date moves every vaccine not yet given; one that becomes a child's also gets a schedule.
  if (dob && dob.getTime() !== before.dob.getTime()) {
    const pending = await prisma.vaccination.findMany({ where: { memberId, givenDate: null } });
    const any = await prisma.vaccination.count({ where: { memberId } });
    if (any === 0) await generateVaccinationsForChild(memberId, dob);
    else if (pending.length) {
      const weeks = new Map(
        (await prisma.vaccineSchedule.findMany({ where: { code: { in: pending.map((v) => v.vaccineCode) } } })).map((s) => [s.code, s.dueAgeWeeks])
      );
      await prisma.$transaction(
        pending.map((v) =>
          prisma.vaccination.update({
            where: { id: v.id },
            data: { dueDate: new Date(dob.getTime() + (weeks.get(v.vaccineCode) ?? 0) * 7 * 24 * 3600 * 1000), notifiedAt: null },
          })
        )
      );
    }
  }
  res.json(toMemberDto(member));
});

// The language Member Mode speaks to this person. It is theirs to choose: a caregiver can
// set it, and so can the person on their own login. Viewers only look.
membersRouter.patch("/:memberId/language", requireMemberRole("ADMIN", "CAREGIVER", "MEMBER"), async (req, res) => {
  const input = UpdateLanguageInput.safeParse(req.body ?? {});
  if (!input.success) return res.status(400).json({ error: "Choose English or Hindi" });
  const member = await prisma.memberProfile.update({ where: { id: String(req.params.memberId) }, data: { language: input.data.language } });
  res.json(toMemberDto(member));
});

// Blood group, allergies, conditions and emergency contacts: anyone caring for the
// person can keep these right, not only the admin.
membersRouter.patch("/:memberId/medical", requireMemberRole("ADMIN", "CAREGIVER"), async (req, res) => {
  const input = UpdateMedicalInput.safeParse(req.body ?? {});
  if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });
  const { bloodGroup, allergies, conditions, contacts } = input.data;
  const member = await prisma.memberProfile.update({
    where: { id: String(req.params.memberId) },
    data: {
      bloodGroup,
      allergies: allergies === undefined ? undefined : allergies || null,
      conditions: conditions === undefined ? undefined : conditions || null,
      emergencyContacts: contacts?.map((c) => ({ name: c.name, relation: c.relation || undefined, phone: c.phone })),
    },
  });
  res.json(toMemberDto(member));
});

export const invitesRouter = Router();
invitesRouter.use(requireAuth);
invitesRouter.use(rateLimit({ name: "invite-user", windowMs: 15 * 60 * 1000, max: 10, key: (req) => req.userId }));

invitesRouter.post("/:code/accept", async (req, res) => {
  const invite = await prisma.invite.findUnique({ where: { code: String(req.params.code).toUpperCase() } });
  if (!invite || invite.usedBy || invite.expiresAt < new Date())
    return res.status(404).json({ error: "Invite code is invalid or expired" });
  const existing = await prisma.membership.findUnique({
    where: { userId_familyId: { userId: req.userId, familyId: invite.familyId } },
  });
  if (existing) return res.status(409).json({ error: "You're already in this family" });

  const accepted = await prisma
    .$transaction(async (tx) => {
      // Claim first: only one concurrent redeemer can flip usedBy from null.
      const { count } = await tx.invite.updateMany({
        where: { id: invite.id, usedBy: null, expiresAt: { gt: new Date() } },
        data: { usedBy: req.userId },
      });
      if (count === 0) return false;
      await tx.membership.create({
        data: {
          userId: req.userId,
          familyId: invite.familyId,
          role: invite.role,
          memberProfileId: invite.memberProfileId,
        },
      });
      return true;
    })
    .catch(() => false);
  if (!accepted) return res.status(404).json({ error: "Invite code is invalid or expired" });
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
  timezone: string;
  avatarStyle: string | null;
  language: string;
  bloodGroup: string | null;
  allergies: string | null;
  conditions: string | null;
  emergencyContacts: unknown;
};

export function toMemberDto(m: MemberRow) {
  const medical: MedicalInfoDto = {
    bloodGroup: m.bloodGroup as MedicalInfoDto["bloodGroup"],
    allergies: m.allergies,
    conditions: m.conditions,
    contacts: Array.isArray(m.emergencyContacts) ? (m.emergencyContacts as EmergencyContact[]) : [],
  };
  return {
    id: m.id,
    familyId: m.familyId,
    name: m.name,
    dob: m.dob.toISOString().slice(0, 10),
    sex: m.sex,
    relation: m.relation,
    isManaged: m.isManaged,
    timezone: m.timezone,
    avatarStyle: m.avatarStyle,
    language: (m.language === "hi" ? "hi" : "en") as Lang,
    medical,
  };
}
