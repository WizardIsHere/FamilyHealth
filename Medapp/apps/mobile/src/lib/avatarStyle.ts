import type { MemberProfileDto } from "@familyhealth/shared";
import { ageInYears } from "./dates";

// 3D people from Microsoft Fluent Emoji (MIT, see assets/fluent/LICENSE).
// Pure rules only (no images), so tests can run them. A member's look is stored as "<figure>:<tone>" in avatarStyle; null means "pick from age and sex".

export const FIGURES = [
  { key: "old_woman", label: "Older woman" },
  { key: "old_man", label: "Older man" },
  { key: "older_person", label: "Older person" },
  { key: "woman", label: "Woman" },
  { key: "man", label: "Man" },
  { key: "person", label: "Person" },
  { key: "woman_with_headscarf", label: "Headscarf" },
  { key: "man_wearing_turban", label: "Turban" },
  { key: "man_beard", label: "Beard" },
  { key: "woman_curly_hair", label: "Curly hair" },
  { key: "girl", label: "Girl" },
  { key: "boy", label: "Boy" },
  { key: "child", label: "Child" },
  { key: "baby", label: "Baby" },
] as const;
export type Figure = (typeof FIGURES)[number]["key"];

export const TONES = [
  { key: "default", label: "Emoji yellow", swatch: "#FFC83D" },
  { key: "light", label: "Light", swatch: "#F7D7C4" },
  { key: "medium-light", label: "Medium light", swatch: "#D8B094" },
  { key: "medium", label: "Medium", swatch: "#BB9167" },
  { key: "medium-dark", label: "Medium dark", swatch: "#8E562E" },
  { key: "dark", label: "Dark", swatch: "#613D30" },
] as const;
export type Tone = (typeof TONES)[number]["key"];


type Who = Pick<MemberProfileDto, "sex" | "dob"> & { avatarStyle?: string | null };

export function defaultFigure(m: Pick<MemberProfileDto, "sex" | "dob">): Figure {
  const age = ageInYears(m.dob.slice(0, 10));
  const f = m.sex === "FEMALE", male = m.sex === "MALE";
  if (age < 2) return "baby";
  if (age < 13) return f ? "girl" : male ? "boy" : "child";
  if (age < 60) return f ? "woman" : male ? "man" : "person";
  return f ? "old_woman" : male ? "old_man" : "older_person";
}

export function parseStyle(m: Who): { figure: Figure; tone: Tone } {
  const [figure, tone] = (m.avatarStyle ?? "").split(":");
  const okFigure = FIGURES.some((x) => x.key === figure);
  const okTone = TONES.some((x) => x.key === tone);
  return { figure: okFigure ? (figure as Figure) : defaultFigure(m), tone: okTone ? (tone as Tone) : "default" };
}
