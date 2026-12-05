// Pure, testable mapping from a family member's profile to how their 3D avatar looks.
// Procedural on purpose: no per-user model files to host, and nothing about a person's
// real face is stored or uploaded.

export type AvatarSpec = {
  skin: string;
  hair: string;
  shirt: string;
  hairStyle: "short" | "long" | "bun" | "bald" | "tuft";
  glasses: boolean;
  headScale: number; // children read as younger with a proportionally larger head
  bodyScale: number;
};

const SKINS = ["#F1C7A5", "#E0AC84", "#C68863", "#A56A45", "#8A5336"];
const SHIRTS = ["#4F46E5", "#059669", "#D97706", "#0EA5E9", "#DB2777", "#7C3AED"];
const DARK_HAIR = ["#1F1612", "#2C1B12", "#3B2417"];

export function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function ageFromDob(dob: string, now = new Date()): number {
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return 30;
  return Math.max(0, (now.getTime() - d.getTime()) / (365.25 * 24 * 3600 * 1000));
}

export function avatarSpec(input: { name: string; sex: "MALE" | "FEMALE" | "OTHER"; age: number }): AvatarSpec {
  const h = hashString(input.name);
  const { sex, age } = input;
  const elder = age >= 60;
  const child = age < 13;
  const baby = age < 3;

  const hairStyle: AvatarSpec["hairStyle"] = baby
    ? "tuft"
    : elder && sex !== "FEMALE" && h % 2 === 0
      ? "bald"
      : sex === "FEMALE"
        ? elder
          ? "bun"
          : "long"
        : "short";

  return {
    skin: SKINS[h % SKINS.length],
    hair: elder ? "#D4D4D8" : DARK_HAIR[(h >> 3) % DARK_HAIR.length],
    shirt: SHIRTS[(h >> 5) % SHIRTS.length],
    hairStyle,
    glasses: elder || (!child && h % 5 === 0),
    headScale: baby ? 1.25 : child ? 1.12 : 1,
    bodyScale: baby ? 0.62 : child ? 0.8 : 1,
  };
}
