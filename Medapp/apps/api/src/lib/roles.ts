import type { Role } from "@prisma/client";

/** Why a role change or removal is refused, or null if it's fine. Kept pure so it's tested. */
export function roleChangeProblem(opts: { target: { role: Role; isMe: boolean }; newRole?: Role; remove?: boolean; admins: number }): string | null {
  const { target, newRole, remove, admins } = opts;
  if (target.role === "MEMBER") return remove ? null : "This login belongs to a person's own page. Remove it and invite them again to change it.";
  if (remove && target.isMe) return "You can't remove yourself. Hand over admin first, or use Delete my account.";
  const losesAdmin = target.role === "ADMIN" && (remove || newRole !== "ADMIN");
  if (losesAdmin && admins <= 1) return "The family needs at least one admin. Make someone else an admin first.";
  return null;
}
