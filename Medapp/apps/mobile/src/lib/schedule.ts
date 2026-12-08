import type { MedicationDto } from "@familyhealth/shared";
import { hhmmLabel, WEEKDAYS_SHORT } from "./dates";

/** "8:00 AM, 9:00 PM, every day" or "2 at a time, 8:00 AM, Mon, Thu". */
export function scheduleLine(m: Pick<MedicationDto, "timesOfDay" | "daysOfWeek" | "quantity">) {
  const times = m.timesOfDay.map(hhmmLabel).join(", ");
  const days = m.daysOfWeek.length === 0 || m.daysOfWeek.length === 7 ? "every day" : m.daysOfWeek.map((d) => WEEKDAYS_SHORT[d]).join(", ");
  const qty = m.quantity > 1 ? `${m.quantity} at a time, ` : "";
  return `${qty}${times}, ${days}`;
}
