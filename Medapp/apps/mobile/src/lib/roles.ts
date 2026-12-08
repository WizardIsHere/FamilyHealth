import type { Role } from "@familyhealth/shared";

/** Admins and caregivers change things; a viewer only looks, and a person edits only via Member Mode. */
export const canChange = (role?: Role | null) => role === "ADMIN" || role === "CAREGIVER";

export const ROLE_NAME: Record<Role, string> = { ADMIN: "Admin", CAREGIVER: "Caregiver", MEMBER: "Own page", VIEWER: "Viewer" };

export const ROLE_HELP: Record<Role, string> = {
  ADMIN: "Everything, including who has access",
  CAREGIVER: "Sees everyone, marks doses, adds medicines, readings and appointments",
  MEMBER: "Sees only their own page and marks their own doses",
  VIEWER: "Sees everyone, changes nothing",
};
