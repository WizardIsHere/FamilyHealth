// How a month of doses reads on the person's page.
import type { AdherenceDayDto } from "@familyhealth/shared";

/** full: every dose taken. missed: at least one missed. partial: skipped or not all marked. today: still going. */
export type DayMark = "full" | "missed" | "partial" | "today" | "none";

export function dayMark(day: AdherenceDayDto | undefined, isToday: boolean): DayMark {
  if (!day || day.total === 0) return "none";
  if (day.missed > 0) return "missed";
  if (day.taken === day.total) return "full";
  return isToday ? "today" : "partial";
}

/** Finished days only: today is still going, so it doesn't count yet. */
export function monthSummary(days: AdherenceDayDto[], today: string) {
  const past = days.filter((d) => d.date < today && d.total > 0);
  const taken = past.reduce((sum, d) => sum + d.taken, 0);
  const total = past.reduce((sum, d) => sum + d.total, 0);
  return {
    days: past.length,
    fullDays: past.filter((d) => d.taken === d.total).length,
    missedDays: past.filter((d) => d.missed > 0).length,
    percent: total ? Math.round((taken / total) * 100) : null,
  };
}
