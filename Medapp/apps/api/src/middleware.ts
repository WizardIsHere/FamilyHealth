import type { Request, Response, NextFunction } from "express";
import type { Role } from "@prisma/client";
import { verifyAccessToken } from "./auth.js";
import { prisma } from "./db.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId: string;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace(/^Bearer /, "");
  const userId = token && verifyAccessToken(token);
  if (!userId) return res.status(401).json({ error: "Not logged in" });
  req.userId = userId;
  next();
}

// Checks the caller's Membership.role in the family named by req.params.familyId.
export function requireFamilyRole(...allowed: Role[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const membership = await prisma.membership.findUnique({
      where: { userId_familyId: { userId: req.userId, familyId: String(req.params.familyId) } },
    });
    if (!membership || !allowed.includes(membership.role))
      return res.status(403).json({ error: "You don't have access to this family" });
    next();
  };
}

// Checks the caller's Membership.role in the family that owns req.params.memberId.
export function requireMemberRole(...allowed: Role[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const member = await prisma.memberProfile.findUnique({ where: { id: String(req.params.memberId) } });
    if (!member) return res.status(404).json({ error: "Member not found" });
    const membership = await prisma.membership.findUnique({
      where: { userId_familyId: { userId: req.userId, familyId: member.familyId } },
    });
    if (!membership || !allowed.includes(membership.role))
      return res.status(403).json({ error: "You don't have access to this family" });
    next();
  };
}
