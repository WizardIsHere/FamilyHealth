import { Router } from "express";
import { prisma } from "./db.js";
import { rm } from "node:fs/promises";
import path from "node:path";
import { requireAuth } from "./middleware.js";
import { UPLOAD_DIR } from "./reports.js";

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

// DPDP: deletes this account and, where nothing else depends on it, the health data too.
// - Sole member of a family: the family, its profiles and uploaded report files are erased.
// - Sole ADMIN of a family others still use: the longest-standing other member is promoted
//   first, so the family is never left without an admin.
accountRouter.delete("/", async (req, res) => {
  const memberships = await prisma.membership.findMany({ where: { userId: req.userId } });
  const fileKeys: string[] = [];

  for (const m of memberships) {
    const others = await prisma.membership.findMany({
      where: { familyId: m.familyId, userId: { not: req.userId } },
      orderBy: { id: "asc" },
    });
    if (others.length === 0) {
      const reports = await prisma.labReport.findMany({ where: { member: { familyId: m.familyId } }, select: { fileKey: true } });
      fileKeys.push(...reports.map((r) => r.fileKey));
      await prisma.family.delete({ where: { id: m.familyId } });
    } else if (m.role === "ADMIN" && !others.some((o) => o.role === "ADMIN")) {
      const heir = others.find((o) => o.role === "CAREGIVER") ?? others[0];
      await prisma.membership.update({ where: { id: heir.id }, data: { role: "ADMIN" } });
    }
  }

  await prisma.user.delete({ where: { id: req.userId } });
  await Promise.all(fileKeys.map((k) => rm(path.join(UPLOAD_DIR, path.basename(k)), { force: true })));
  res.status(204).end();
});
