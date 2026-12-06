import { Router, type Request } from "express";
import { timingSafeEqual } from "node:crypto";
import { runAppointmentCheck, runDoseCheck, runVaccineCheck } from "./notifications.js";
import { resumePendingReports } from "./reports.js";
import { sweepRateLimits } from "./lib/ratelimit.js";
import { resetDemo } from "./demoData.js";

// Scheduled work for when the API runs as serverless functions, where there is no
// long-lived process for the setInterval timers in index.ts. Both routes need
// "Authorization: Bearer $CRON_SECRET", which Vercel Cron sends on its own.
//
//   GET /cron/daily     Vercel Cron, once a day (vercel.json). Vaccine reminders and
//                       housekeeping; with DEMO_MODE=1 it also resets the public demo.
//   GET /cron/frequent  Every 5 minutes, from any scheduler (.github/workflows/scheduler.yml,
//                       or Vercel Cron on a paid plan). Missed-dose alerts, the day-before
//                       appointment reminder, and retries of reports stuck mid-analysis.
export const cronRouter = Router();

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  const header = req.headers.authorization;
  if (!secret || !header) return false;
  const given = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const STUCK_REPORT_MS = 10 * 60 * 1000;

cronRouter.get("/daily", async (req, res) => {
  if (!authorized(req)) return res.sendStatus(401);
  const demo = process.env.DEMO_MODE === "1";
  if (demo) await resetDemo();
  await runVaccineCheck();
  await runAppointmentCheck();
  await runDoseCheck();
  await sweepRateLimits();
  res.json({ ok: true, demoReset: demo });
});

cronRouter.get("/frequent", async (req, res) => {
  if (!authorized(req)) return res.sendStatus(401);
  await runDoseCheck();
  await runAppointmentCheck();
  const reportsRetried = await resumePendingReports(STUCK_REPORT_MS);
  res.json({ ok: true, reportsRetried });
});
