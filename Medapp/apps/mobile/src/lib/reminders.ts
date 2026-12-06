import type { DoseDto } from "@familyhealth/shared";
import { amountText } from "./doseWords";

/** One local notification to schedule on this phone. */
export type PlannedReminder = {
  /** Stable id, so rescheduling the same plan replaces rather than duplicates. */
  id: string;
  at: Date;
  title: string;
  body: string;
  data: { kind: "dose"; memberId: string; dueAt: string; nudge: boolean };
};

/** A second, gentler reminder if the dose still isn't marked taken. */
export const NUDGE_AFTER_MS = 20 * 60 * 1000;
/** iOS keeps at most 64 scheduled notifications per app; leave room for others. */
export const MAX_SCHEDULED = 60;

const label = (d: DoseDto) => [d.medicationName, d.strength].filter(Boolean).join(" ");

/**
 * Turns the coming days' doses into reminders: one at each due time (doses due
 * together share a reminder) and a nudge 20 minutes later. Doses already taken or
 * skipped get none; times in the past are dropped. `time` formats a due time.
 */
export function planReminders(memberId: string, doses: DoseDto[], now: Date, time: (iso: string) => string): PlannedReminder[] {
  const due = new Map<string, DoseDto[]>();
  for (const d of doses) {
    if (d.status !== "PENDING") continue;
    due.set(d.dueAt, [...(due.get(d.dueAt) ?? []), d]);
  }

  const plan: PlannedReminder[] = [];
  for (const [dueAt, group] of due) {
    const at = new Date(dueAt);
    const one = group.length === 1 ? group[0] : null;
    const names = group.map(label).join(", ");
    const detail = one ? [amountText(one.quantity, one.form), one.instructions?.trim() || null].filter(Boolean).join(" · ") : names;

    if (at > now) {
      plan.push({
        id: `dose:${memberId}:${dueAt}`,
        at,
        title: one ? `Time for ${label(one)}` : `Time for ${group.length} medicines`,
        body: detail,
        data: { kind: "dose", memberId, dueAt, nudge: false },
      });
    }
    const nudgeAt = new Date(at.getTime() + NUDGE_AFTER_MS);
    if (nudgeAt > now) {
      plan.push({
        id: `dose-nudge:${memberId}:${dueAt}`,
        at: nudgeAt,
        title: one ? `Still to take: ${label(one)}` : `Still to take: ${group.length} medicines`,
        body: `Due at ${time(dueAt)}. Open the app and tap "I took it".`,
        data: { kind: "dose", memberId, dueAt, nudge: true },
      });
    }
  }
  return plan.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_SCHEDULED);
}
