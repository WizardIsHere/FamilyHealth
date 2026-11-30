import { Router } from "express";
import { prisma } from "./db.js";
import { requireAuth } from "./middleware.js";

export const accountRouter = Router();
accountRouter.use(requireAuth);

// DPDP: full export of everything this account can see, in one JSON document.
accountRouter.get("/export", async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: req.userId },
    select: { id: true, email: true, name: true, createdAt: true },
  });
  const memberships = await prisma.membership.findMany({
    where: { userId: req.userId },
    include: {
      family: {
        include: {
          members: {
            include: {
              medications: { include: { schedules: { include: { doseLogs: true } }, refill: true } },
              labReports: { include: { results: true, aiSummary: true } },
              vaccinations: true,
            },
          },
        },
      },
    },
  });

  res.setHeader("Content-Disposition", "attachment; filename=familyhealth-export.json");
  res.json({ exportedAt: new Date().toISOString(), user, families: memberships.map((m) => ({ role: m.role, ...m.family })) });
});

// DPDP: deletes this account. Family/member records survive if other users still
// belong to the family — this only removes the requesting user and their own tokens.
accountRouter.delete("/", async (req, res) => {
  await prisma.user.delete({ where: { id: req.userId } });
  res.status(204).end();
});
