import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { runDoseCheck, runVaccineCheck } from "./notifications.js";
import { resetDemo } from "./demoData.js";

// Vercel Cron calls GET /cron/daily (see vercel.json) with "Authorization: Bearer $CRON_SECRET".
// On serverless there is no long-lived process for the setInterval timers in index.ts, so the
// checks run here instead. With DEMO_MODE=1 this also wipes the database and re-seeds the demo.
export const cronRouter = Router();

function authorized(header: string | undefined) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !header) return false;
  const given = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

cronRouter.get("/daily", async (req, res) => {
  if (!authorized(req.headers.authorization)) return res.sendStatus(401);
  const demo = process.env.DEMO_MODE === "1";
  if (demo) await resetDemo();
  await runVaccineCheck();
  await runDoseCheck();
  res.json({ ok: true, demoReset: demo });
});
