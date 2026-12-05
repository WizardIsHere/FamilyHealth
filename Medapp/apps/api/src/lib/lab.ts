import type { LabFlag } from "@familyhealth/shared";

// Deterministic, not AI. A value outside its reference range is HIGH/LOW; one far
// outside (see CRITICAL_MARGIN) is CRITICAL. With no numeric value or no range the
// result is UNKNOWN, never a reassuring NORMAL.
// NOTE: the margin is a coarse heuristic, not clinical guidance. Replace with
// per-analyte critical limits from a lab reference before relying on it.
export const CRITICAL_MARGIN = 0.3;

export function computeFlag(value: number | null, low: number | null, high: number | null): LabFlag {
  if (value === null || (low === null && high === null)) return "UNKNOWN";
  if (low !== null && value < low) return value < low * (1 - CRITICAL_MARGIN) ? "CRITICAL" : "LOW";
  if (high !== null && value > high) return value > high * (1 + CRITICAL_MARGIN) ? "CRITICAL" : "HIGH";
  return "NORMAL";
}

/** Grouping key so "HbA1c", "Hb A1c" and "HBA1C" form one trend series. */
export function normalizeTestName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

export const DISCLAIMER = "This is not medical advice — please discuss these results with your doctor.";

/** The disclaimer is appended by code so it never depends on the model obeying the prompt. */
export function withDisclaimer(summary: string): string {
  const body = summary.replace(/this is not medical advice[^\n]*$/i, "").trim();
  return `${body}\n\n${DISCLAIMER}`;
}

/** Text extracted from an uploaded document is untrusted: flatten it before it enters a prompt. */
export function sanitizeForPrompt(s: string, max = 80): string {
  return s.replace(/[\r\n\t]+/g, " ").replace(/[<>`]/g, "").slice(0, max).trim();
}
