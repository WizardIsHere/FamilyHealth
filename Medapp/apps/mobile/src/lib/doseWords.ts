// How a dose is put into words: on screen, in reminders, and read aloud.

const NOUNS: Record<string, [string, string]> = {
  capsule: ["capsule", "capsules"],
  syrup: ["dose", "doses"],
  drops: ["drop", "drops"],
  inhaler: ["puff", "puffs"],
  injection: ["injection", "injections"],
};

/** "1 tablet", "2 capsules", "3 drops": the amount in the medicine's own unit. */
export function amountText(quantity: number | undefined, form?: string | null): string {
  const n = quantity && quantity > 0 ? quantity : 1;
  const [one, many] = NOUNS[(form ?? "").toLowerCase()] ?? ["tablet", "tablets"];
  return `${n} ${n === 1 ? one : many}`;
}

const UNITS: [RegExp, string, string][] = [
  [/^mcg$|^µg$/i, "microgram", "micrograms"],
  [/^mg$/i, "milligram", "milligrams"],
  [/^ml$/i, "millilitre", "millilitres"],
  [/^iu$/i, "unit", "units"],
  [/^g$/i, "gram", "grams"],
];

/** "500 mg" → "500 milligrams", "1 mg" → "1 milligram", "10 mg/5 ml" → "10 milligrams per 5 millilitres". */
export function spokenStrength(strength: string): string {
  return strength
    .replace(/(\d+(?:\.\d+)?)\s*(mcg|µg|mg|ml|iu|g)\b/gi, (_m, num: string, unit: string) => {
      const [, one, many] = UNITS.find(([re]) => re.test(unit))!;
      return `${num} ${num === "1" ? one : many}`;
    })
    .replace(/(\d)\s*%/g, "$1 percent")
    .replace(/\s*\/\s*/g, " per ");
}

const sentence = (s: string) => {
  const t = s.trim();
  return t ? (/[.!?]$/.test(t) ? t : `${t}.`) : "";
};

type SpokenDose = { medicationName: string; strength?: string | null; quantity?: number; form?: string | null; instructions?: string | null };

/**
 * What Member Mode reads aloud. `dueNow` picks "It's time for…" over "Your next
 * medicine is…", and `time` is the already formatted due time ("8:00 PM").
 */
export function doseSentence(dose: SpokenDose, opts: { dueNow: boolean; time: string }): string {
  const what = [dose.medicationName, dose.strength ? spokenStrength(dose.strength) : null].filter(Boolean).join(", ");
  const opening = opts.dueNow ? `It's time for your ${what}.` : `Your next medicine is ${what}, at ${opts.time}.`;
  return [opening, `Take ${amountText(dose.quantity, dose.form)}.`, sentence(dose.instructions ?? "")].filter(Boolean).join(" ");
}
