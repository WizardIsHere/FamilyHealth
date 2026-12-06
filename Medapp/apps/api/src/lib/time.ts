// Timezone math without a dependency: convert a wall-clock time in an IANA zone to a UTC Date.

function offsetMs(utc: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(utc);
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(utc.getTime() / 1000) * 1000;
}

export function isValidTimezone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** The calendar date (y, m, d, weekday) of `at` as seen in `timeZone`. */
export function zonedDate(at: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { y: Number(get("year")), m: Number(get("month")), d: Number(get("day")), dow };
}

/** UTC instant for y-m-d h:min wall-clock in `timeZone`. */
export function zonedToUtc(y: number, m: number, d: number, h: number, min: number, timeZone: string): Date {
  const guess = new Date(Date.UTC(y, m - 1, d, h, min));
  const first = new Date(guess.getTime() - offsetMs(guess, timeZone));
  // second pass handles DST boundaries
  return new Date(guess.getTime() - offsetMs(first, timeZone));
}

/** Start of the member's local day containing `at`, offset by `dayOffset` days. */
export function startOfLocalDay(at: Date, timeZone: string, dayOffset = 0): Date {
  const { y, m, d } = zonedDate(at, timeZone);
  return zonedToUtc(y, m, d + dayOffset, 0, 0, timeZone);
}

/** YYYY-MM-DD of `at` in `timeZone`. */
export function localDateString(at: Date, timeZone: string): string {
  const { y, m, d } = zonedDate(at, timeZone);
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
