// How a blood pressure or sugar reading is put into words.
import type { ReadingDto, ReadingFlag, ReadingKind, SugarContext } from "@familyhealth/shared";

export const KIND_NAME: Record<ReadingKind, string> = { BP: "Blood pressure", SUGAR: "Blood sugar" };

export const FLAG_WORD: Record<ReadingFlag, string> = {
  VERY_LOW: "Very low",
  LOW: "Low",
  NORMAL: "In range",
  HIGH: "High",
  VERY_HIGH: "Very high",
};

export const CONTEXT_WORD: Record<SugarContext, string> = { FASTING: "Fasting", AFTER_MEAL: "After a meal", RANDOM: "Other time" };

/** "138/86" or "124 mg/dL". */
export function readingValue(r: Pick<ReadingDto, "kind" | "systolic" | "diastolic" | "sugar">): string {
  return r.kind === "BP" ? `${r.systolic}/${r.diastolic}` : `${r.sugar} mg/dL`;
}

/** The usual range, as the screen explains it. */
export function rangeNote(kind: ReadingKind, first?: string): string {
  const doctor = first ? `${first}'s doctor` : "Their doctor";
  return kind === "BP"
    ? `The usual target is under 140/90. ${doctor} may set a different one.`
    : `Usual targets: 80 to 130 fasting, under 180 two hours after a meal. ${doctor} may set different ones.`;
}

/**
 * The average of the readings from the last `days` days before `now`: "136/86" or
 * "128 mg/dL". Sugar averages fasting readings only, since meals swing it. Null when
 * there's nothing to average.
 */
export function averageText(readings: ReadingDto[], days: number, now = Date.now()): string | null {
  const since = now - days * 24 * 3600 * 1000;
  const recent = readings.filter((r) => new Date(r.takenAt).getTime() >= since);
  const avg = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);
  if (recent[0]?.kind === "BP") return `${avg(recent.map((r) => r.systolic ?? 0))}/${avg(recent.map((r) => r.diastolic ?? 0))}`;
  const fasting = recent.filter((r) => r.context === "FASTING").map((r) => r.sugar ?? 0);
  return fasting.length ? `${avg(fasting)} mg/dL fasting` : null;
}

/** Plain advice to show beside a reading in the urgent range, while writing it down. */
export function urgentAdvice(kind: ReadingKind, flag: ReadingFlag): string | null {
  if (kind === "BP" && flag === "VERY_HIGH")
    return "Sit quietly for five minutes and measure again. If it stays this high, or there is chest pain, breathlessness, weakness or a bad headache, call the doctor or go to emergency now.";
  if (kind === "SUGAR" && flag === "VERY_LOW")
    return "Give something sugary now, like juice, glucose or a sweet, and check again in 15 minutes. If they are drowsy or confused, call for help.";
  if (kind === "SUGAR" && flag === "VERY_HIGH")
    return "Call the doctor today, sooner if they feel unwell, very thirsty, or are vomiting.";
  return null;
}
