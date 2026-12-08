// One page for the doctor: who the person is, what they take, how the doses went, the
// home readings, the latest lab values and what the family wants to ask. Built once as
// plain sections, then drawn on screen and printed as HTML from the same model.
import type { AdherenceDayDto, AppointmentDto, LabReportDto, MedicationDto, MemberProfileDto, ReadingDto } from "@familyhealth/shared";
import { addDays, clock, longDate, shortDate, toDay } from "./dates";
import { amountText } from "./doseWords";
import { emergencyFacts } from "./emergency";
import { scheduleLine } from "./schedule";

export type SummarySection = {
  title: string;
  lines?: string[];
  table?: { head: string[]; rows: string[][]; /** row indexes to set in bold: values out of range */ strong?: number[] };
  empty?: string;
};
export type VisitSummary = { title: string; subtitle: string; sections: SummarySection[]; footer: string };

export type VisitInput = {
  member: MemberProfileDto;
  meds: MedicationDto[];
  adherence: AdherenceDayDto[];
  bp: ReadingDto[];
  sugar: ReadingDto[];
  reports: LabReportDto[];
  appointments: AppointmentDto[];
  today: string;
  now?: number;
};

const DAYS = 30;
const time = (iso: string) => {
  const c = clock(iso);
  return `${c.time} ${c.meridiem}`;
};
const dayOf = (iso: string) => shortDate(toDay(new Date(iso)));
const avg = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const dayList = (days: string[]) => days.map((d) => shortDate(d).replace(/^\w+ /, "")).join(", ");

function dosesSection(days: AdherenceDayDto[], today: string): SummarySection {
  const from = addDays(today, -DAYS);
  const past = days.filter((d) => d.date >= from && d.date < today && d.total > 0);
  const title = `Doses, last ${DAYS} days`;
  if (!past.length) return { title, empty: "No doses recorded in this time." };
  const taken = past.reduce((s, d) => s + d.taken, 0);
  const total = past.reduce((s, d) => s + d.total, 0);
  const missed = past.filter((d) => d.missed > 0).map((d) => d.date);
  const skipped = past.filter((d) => d.skipped > 0).map((d) => d.date);
  return {
    title,
    lines: [
      `Taken ${taken} of ${total} doses (${Math.round((taken / total) * 100)}%).`,
      missed.length ? `Missed a dose on ${plural(missed.length, "day")}: ${dayList(missed)}.` : "No doses missed.",
      ...(skipped.length ? [`Skipped on purpose on ${plural(skipped.length, "day")}: ${dayList(skipped)}.`] : []),
    ],
  };
}

function bpSection(rs: ReadingDto[]): SummarySection | null {
  if (!rs.length) return null;
  const hi = rs.reduce((a, b) => ((b.systolic ?? 0) > (a.systolic ?? 0) ? b : a));
  const lo = rs.reduce((a, b) => ((b.systolic ?? 0) < (a.systolic ?? 0) ? b : a));
  const high = rs.filter((r) => r.flag === "HIGH" || r.flag === "VERY_HIGH").length;
  const recent = rs.slice(0, 10);
  return {
    title: `Blood pressure at home, last ${DAYS} days`,
    lines: [
      `${plural(rs.length, "reading")}, average ${avg(rs.map((r) => r.systolic ?? 0))}/${avg(rs.map((r) => r.diastolic ?? 0))} mmHg.`,
      `Highest ${hi.systolic}/${hi.diastolic} on ${dayOf(hi.takenAt)}; lowest ${lo.systolic}/${lo.diastolic} on ${dayOf(lo.takenAt)}.`,
      high ? `${plural(high, "reading")} at or above 140/90.` : "None at or above 140/90.",
    ],
    table: {
      head: ["Day", "Time", "mmHg", "Pulse"],
      rows: recent.map((r) => [dayOf(r.takenAt), time(r.takenAt), `${r.systolic}/${r.diastolic}`, r.pulse ? String(r.pulse) : ""]),
      strong: recent.flatMap((r, i) => (r.flag === "NORMAL" ? [] : [i])),
    },
  };
}

function sugarSection(rs: ReadingDto[]): SummarySection | null {
  if (!rs.length) return null;
  const group = (context: ReadingDto["context"], label: string, limit: number) => {
    const xs = rs.filter((r) => r.context === context).map((r) => r.sugar ?? 0);
    if (!xs.length) return [];
    const over = xs.filter((x) => x > limit).length;
    return [`${label}: ${plural(xs.length, "reading")}, average ${avg(xs)} mg/dL, from ${Math.min(...xs)} to ${Math.max(...xs)}${over ? ` (${over} above ${limit})` : ""}.`];
  };
  const recent = rs.slice(0, 10);
  const when = { FASTING: "Fasting", AFTER_MEAL: "After a meal", RANDOM: "Other" } as const;
  return {
    title: `Blood sugar at home, last ${DAYS} days`,
    lines: [...group("FASTING", "Fasting", 130), ...group("AFTER_MEAL", "After a meal", 180), ...group("RANDOM", "Other times", 180)],
    table: {
      head: ["Day", "Time", "mg/dL", "When"],
      rows: recent.map((r) => [dayOf(r.takenAt), time(r.takenAt), String(r.sugar), r.context ? when[r.context] : ""]),
      strong: recent.flatMap((r, i) => (r.flag === "NORMAL" ? [] : [i])),
    },
  };
}

function labSection(reports: LabReportDto[]): SummarySection | null {
  const ready = reports
    .filter((r) => r.status === "READY" && r.results.length)
    .sort((a, b) => (b.reportDate ?? b.createdAt).localeCompare(a.reportDate ?? a.createdAt))[0];
  if (!ready) return null;
  const order = { CRITICAL: 0, HIGH: 1, LOW: 1, UNKNOWN: 2, NORMAL: 3 } as const;
  const results = [...ready.results].sort((a, b) => order[a.flag] - order[b.flag]);
  const range = (r: (typeof results)[number]) => (r.refLow != null && r.refHigh != null ? `${r.refLow} to ${r.refHigh}` : r.refHigh != null ? `under ${r.refHigh}` : "");
  const word = { CRITICAL: "Critical", HIGH: "High", LOW: "Low", UNKNOWN: "", NORMAL: "" } as const;
  return {
    title: "Latest lab report",
    lines: [`Report dated ${longDate((ready.reportDate ?? ready.createdAt).slice(0, 10))}.`],
    table: {
      head: ["Test", "Result", "Usual range", ""],
      rows: results.map((r) => [r.testName, `${r.value}${r.unit ? ` ${r.unit}` : ""}`, range(r), word[r.flag]]),
      strong: results.flatMap((r, i) => (r.flag === "NORMAL" || r.flag === "UNKNOWN" ? [] : [i])),
    },
  };
}

function visitLine(a: AppointmentDto) {
  return [a.doctor, `${shortDate(a.date)}, ${time(a.startsAt)}`, a.purpose, a.place].filter(Boolean).join(", ") + ".";
}

export function buildVisitSummary(input: VisitInput): VisitSummary {
  const { member, today } = input;
  const now = input.now ?? Date.now();
  const f = emergencyFacts(member, member.medical, input.meds, today);
  const active = input.meds.filter((m) => m.active);
  const next = input.appointments.find((a) => new Date(a.startsAt).getTime() > now - 2 * 3600 * 1000);
  const last = [...input.appointments].reverse().find((a) => new Date(a.startsAt).getTime() <= now - 2 * 3600 * 1000);

  const sections: (SummarySection | null)[] = [
    {
      title: "About",
      lines: [`${f.who} (born ${f.born})`, `Blood group: ${f.bloodGroup}`, `Allergies: ${f.allergies}`, `Long-term conditions: ${f.conditions}`],
    },
    {
      title: "Medicines now",
      ...(active.length
        ? {
            table: {
              head: ["Medicine", "How much and when", "Notes"],
              rows: active.map((m) => [`${m.name}${m.strength ? ` ${m.strength}` : ""}`, `${amountText(m.quantity, m.form)}, ${scheduleLine({ ...m, quantity: 1 })}`, m.instructions ?? ""]),
            },
          }
        : { empty: "No medicines recorded." }),
    },
    active.length ? dosesSection(input.adherence, today) : null,
    bpSection(input.bp),
    sugarSection(input.sugar),
    labSection(input.reports),
    next ? { title: "This visit", lines: [visitLine(next), ...(next.notes ? [`To ask or show: ${next.notes}`] : [])] } : null,
    last ? { title: "Last visit", lines: [visitLine(last), ...(last.notes ? [`Notes: ${last.notes}`] : [])] } : null,
  ];

  return {
    title: member.name,
    subtitle: `Summary for the doctor, ${longDate(today)}`,
    sections: sections.filter((s): s is SummarySection => !!s),
    footer: `Prepared by the family with FamilyHealth on ${longDate(today)}. Readings are from a home monitor and doses are as the family marked them.`,
  };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The summary as a printable A4 page. */
export function visitSummaryHtml(s: VisitSummary): string {
  const section = (x: SummarySection) => `
  <section>
    <h2>${esc(x.title)}</h2>
    ${x.empty ? `<p class="muted">${esc(x.empty)}</p>` : ""}
    ${(x.lines ?? []).map((l) => `<p>${esc(l)}</p>`).join("")}
    ${
      x.table
        ? `<table><thead><tr>${x.table.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${x.table.rows
            .map((r, i) => `<tr${x.table!.strong?.includes(i) ? ' class="flag"' : ""}>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`)
            .join("")}</tbody></table>`
        : ""
    }
  </section>`;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(s.title)}: ${esc(s.subtitle)}</title>
<style>
  @page { size: A4; margin: 16mm 15mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 10.5pt/1.45 -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color: #161616; }
  header { border-top: 6px solid #D7261E; padding-top: 10px; margin-bottom: 6px; }
  h1 { font-size: 22pt; line-height: 1.1; margin: 0; }
  .sub { color: #62605C; margin: 2px 0 0; text-transform: uppercase; letter-spacing: 0.08em; font-size: 8.5pt; font-weight: 600; }
  section { break-inside: avoid; margin-top: 14px; }
  h2 { font-size: 8.5pt; text-transform: uppercase; letter-spacing: 0.12em; margin: 0 0 6px; padding-bottom: 4px; border-bottom: 1px solid #161616; }
  p { margin: 0 0 3px; }
  .muted { color: #62605C; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; font-variant-numeric: tabular-nums; }
  th { text-align: left; font-size: 8pt; color: #62605C; font-weight: 600; padding: 3px 8px 3px 0; border-bottom: 1px solid #BDBAB4; }
  td { padding: 4px 8px 4px 0; border-bottom: 1px solid #E4E1DC; vertical-align: top; }
  tr.flag td { font-weight: 700; }
  footer { margin-top: 18px; padding-top: 6px; border-top: 1px solid #E4E1DC; color: #62605C; font-size: 8.5pt; }
</style></head>
<body>
  <header><h1>${esc(s.title)}</h1><p class="sub">${esc(s.subtitle)}</p></header>
  ${s.sections.map(section).join("")}
  <footer>${esc(s.footer)}</footer>
</body></html>`;
}
