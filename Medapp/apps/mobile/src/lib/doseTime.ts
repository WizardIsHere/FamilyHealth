// When a dose was really taken, from a time picked on the dose's own day.

const HOUR = 60 * 60 * 1000;

/**
 * The instant for "taken at HH:MM" on the day the dose was due, in the device's time.
 * A time well before the due time means after midnight (a 9 PM dose taken at 12:30 AM),
 * so it moves to the next day. Returns null for a time that hasn't come yet.
 */
export function takenAtFor(dueAt: string, hhmm: string, now = new Date()): Date | null {
  const due = new Date(dueAt);
  const [h, m] = hhmm.split(":").map(Number);
  const at = new Date(due);
  at.setHours(h, m, 0, 0);
  if (at.getTime() < due.getTime() - 6 * HOUR) at.setDate(at.getDate() + 1);
  return at.getTime() > now.getTime() + 60 * 1000 ? null : at;
}

/** "HH:MM" of an instant in the device's time, for opening the picker on it. */
export function hhmmOf(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
