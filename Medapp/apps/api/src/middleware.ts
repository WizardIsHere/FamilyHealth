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

/** Who may look at a family's data. A VIEWER is only ever in this list. */
export const READERS: Role[] = ["ADMIN", "CAREGIVER", "MEMBER", "VIEWER"];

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

export type Access = { ok: true; role: Role } | { ok: false; status: 403 | 404; error: string };

/**
 * Single source of truth for "can this user act on this member profile?".
 * MEMBER-role users are scoped to their own linked profile only.
 */
export async function checkMemberAccess(userId: string, memberId: string, allowed: Role[]): Promise<Access> {
  const member = await prisma.memberProfile.findUnique({ where: { id: memberId } });
  if (!member) return { ok: false, status: 404, error: "Member not found" };
  const membership = await prisma.membership.findUnique({
    where: { userId_familyId: { userId, familyId: member.familyId } },
  });
  if (!membership || !allowed.includes(membership.role))
    return { ok: false, status: 403, error: "You don't have access to this family" };
  if (membership.role === "MEMBER" && membership.memberProfileId !== member.id)
    return { ok: false, status: 403, error: "You can only view your own health data" };
  return { ok: true, role: membership.role };
}

// Checks access to the member profile named by req.params.memberId.
export function requireMemberRole(...allowed: Role[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const access = await checkMemberAccess(req.userId, String(req.params.memberId), allowed);
    if (!access.ok) return res.status(access.status).json({ error: access.error });
    next();
  };
}
