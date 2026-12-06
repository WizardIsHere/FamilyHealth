// The day's summary as plain text, for the family's WhatsApp group.
import type { OverviewDto } from "@familyhealth/shared";
import { clock, shortDate } from "./dates";

const medName = (d: { medicationName: string; strength: string | null }) => `${d.medicationName}${d.strength ? ` ${d.strength}` : ""}`;
const at = (iso: string) => {
  const c = clock(iso);
  return `${c.time} ${c.meridiem}`;
};

/**
 * "Iyer family, Mon 7 Dec" then one line per person: how many doses were taken, what
 * was missed and what is still to come, then the day's appointments, then anything
 * else that needs attention.
 */
export function daySummary(o: OverviewDto, now = Date.now()): string {
  const family = o.members[0]?.familyName.replace(/\s*\(demo\)$/, "");
  const lines = [`${family ? `${family}, ` : ""}${shortDate(o.date)}`];
  for (const m of o.members) {
    const doses = o.doses.filter((d) => d.memberId === m.id && !d.planned);
    const first = m.name.split(" ")[0];
    if (doses.length === 0) {
      lines.push(`${first}: no medicines ${o.date === o.today ? "today" : "that day"}.`);
      continue;
    }
    const taken = doses.filter((d) => d.status === "TAKEN").length;
    const missed = doses.filter((d) => d.status === "MISSED");
    const toCome = doses.filter((d) => d.status === "PENDING" && new Date(d.dueAt).getTime() > now).length;
    const parts = [`${first}: ${taken} of ${doses.length} taken`];
    if (missed.length) parts.push(`missed ${missed.map((d) => `${medName(d)} at ${at(d.dueAt)}`).join(" and ")}`);
    if (toCome) parts.push(`${toCome} still to come`);
    lines.push(`${parts.join(", ")}.`);
  }
  const visits = (o.appointments ?? []).filter((a) => a.date === o.date);
  if (visits.length) {
    lines.push("", ...visits.map((a) => `${a.memberName.split(" ")[0]}: ${a.doctor} at ${at(a.startsAt)}${a.purpose ? ` (${a.purpose})` : ""}.`));
  }
  if (o.date === o.today) {
    const others = o.alerts.filter((a) => a.kind !== "MISSED_DOSE");
    if (others.length) lines.push("", ...others.map((a) => `${a.title} (${a.detail}).`));
  }
  lines.push("", "Sent from FamilyHealth");
  return lines.join("\n");
}
