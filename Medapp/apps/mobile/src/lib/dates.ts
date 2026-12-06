// Calendar-date helpers. A "day" is a local YYYY-MM-DD string, never a Date at midnight,
// so nothing drifts across timezones.

export const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
export const MONTHS_SHORT = MONTHS.map((m) => m.slice(0, 3));

const pad = (n: number) => String(n).padStart(2, "0");

export function toDay(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDay(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, 12); // noon: immune to DST edges
}

export function todayDay(): string {
  return toDay(new Date());
}

export function addDays(day: string, n: number): string {
  const d = parseDay(day);
  d.setDate(d.getDate() + n);
  return toDay(d);
}

export function addMonths(day: string, n: number): string {
  const d = parseDay(day);
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d.getDate(), last));
  return toDay(target);
}

export function dayParts(day: string) {
  const d = parseDay(day);
  return { y: d.getFullYear(), m: d.getMonth(), d: d.getDate(), dow: d.getDay() };
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseDay(a).getTime() - parseDay(b).getTime()) / 86_400_000);
}

/** "Sat 6 Dec" */
export function shortDate(day: string): string {
  const { m, d, dow } = dayParts(day);
  return `${WEEKDAYS_SHORT[dow]} ${d} ${MONTHS_SHORT[m]}`;
}

/** "6 December 2026" */
export function longDate(day: string): string {
  const { y, m, d } = dayParts(day);
  return `${d} ${MONTHS[m]} ${y}`;
}

/** Today / Yesterday / Tomorrow / "Sat 6 Dec" */
export function relativeDay(day: string, today = todayDay()): string {
  const diff = diffDays(day, today);
  if (diff === 0) return "Today";
  if (diff === -1) return "Yesterday";
  if (diff === 1) return "Tomorrow";
  return shortDate(day);
}

/** "8:00" + "AM" from an ISO instant, in the device's local time. */
export function clock(iso: string): { time: string; meridiem: string } {
  const d = new Date(iso);
  const h = d.getHours();
  return { time: `${h % 12 || 12}:${pad(d.getMinutes())}`, meridiem: h < 12 ? "AM" : "PM" };
}

/** "08:00" (24h schedule value) to "8:00 AM" */
export function hhmmLabel(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? "AM" : "PM"}`;
}

export function hhmm(h: number, m: number): string {
  return `${pad(h)}:${pad(m)}`;
}

export type Slot = "Morning" | "Afternoon" | "Evening" | "Night";
export function slotOf(iso: string): Slot {
  const h = new Date(iso).getHours();
  if (h < 12) return "Morning";
  if (h < 17) return "Afternoon";
  if (h < 20) return "Evening";
  return "Night";
}

export function ageInYears(dob: string, today = todayDay()): number {
  const a = parseDay(dob);
  const b = parseDay(today);
  let years = b.getFullYear() - a.getFullYear();
  if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) years--;
  return years;
}

export function ageLabel(dob: string, today = todayDay()): string {
  const a = parseDay(dob);
  const b = parseDay(today);
  const years = ageInYears(dob, today);
  if (years >= 2) return `${years} years`;
  const months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() - (b.getDate() < a.getDate() ? 1 : 0);
  return `${Math.max(0, months)} ${months === 1 ? "month" : "months"}`;
}

/** 6-week month grid of days (Sunday first, like the wall calendar). Nulls pad outside days. */
export function monthGrid(year: number, month: number): (string | null)[] {
  const first = new Date(year, month, 1, 12);
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array(first.getDay()).fill(null);
  for (let d = 1; d <= days; d++) cells.push(toDay(new Date(year, month, d, 12)));
  while (cells.length % 7) cells.push(null);
  return cells;
}
