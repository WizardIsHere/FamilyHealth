import express from "express";
import { authRouter } from "./auth.js";
import { accountRouter } from "./account.js";
import { familiesRouter, invitesRouter, membersRouter } from "./families.js";
import { medicationsRouter } from "./medications.js";
import { pushTokensRouter, runAppointmentCheck, runDoseCheck, runVaccineCheck } from "./notifications.js";
import { readingsRouter } from "./readings.js";
import { appointmentsRouter } from "./appointments.js";
import { reportsRouter, resumePendingReports } from "./reports.js";
import { vaccinationsRouter } from "./vaccinations.js";
import { overviewRouter } from "./overview.js";
import { cronRouter } from "./cron.js";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", Number(process.env.TRUST_PROXY ?? 0)); // set to 1 behind a single reverse proxy

// Only the report upload route accepts large (base64) bodies; everything else gets 100 KB.
app.use("/members/:memberId/reports", express.json({ limit: "15mb" }));
app.use(express.json({ limit: "100kb" }));

// Native apps don't send an Origin header, so CORS only matters for Expo web/dev.
// Set CORS_ORIGINS="https://app.example.com,..." in production; unset allows any origin (dev only).
const allowedOrigins = process.env.CORS_ORIGINS?.split(",").map((o) => o.trim()).filter(Boolean);
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (!allowedOrigins) res.setHeader("Access-Control-Allow-Origin", "*");
  else if (origin && allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

app.get("/health", (_req, res) => res.json({ ok: true }));
app.use("/cron", cronRouter); // before the routers that require a login for every path
app.use("/auth", authRouter);
app.use("/me", accountRouter);
app.use("/families", familiesRouter);
app.use("/invites", invitesRouter);
app.use("/members", membersRouter);
app.use(medicationsRouter);
app.use("/push-tokens", pushTokensRouter);
app.use(reportsRouter);
app.use(vaccinationsRouter);
app.use(readingsRouter);
app.use(appointmentsRouter);
app.use(overviewRouter);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong, please try again" });
});

export default app;

// On Vercel the app above is the whole function; Vercel Cron drives the checks (cron.ts).
// Everywhere else it runs as one long-lived server with in-process timers.
if (!process.env.VERCEL) {
  const port = Number(process.env.PORT ?? 4000);
  app.listen(port, () => {
    console.log(`API on :${port}`);
    resumePendingReports().catch((err) => console.error("resume pending reports failed", err));
  });

  // ponytail: in-process interval, not a real job queue — fine at this scale, swap for a
  // proper scheduler (e.g. cron worker) if the API ever runs as multiple instances.
  setInterval(() => runDoseCheck().catch((err) => console.error("dose check failed", err)), 5 * 60 * 1000);
  setInterval(() => runVaccineCheck().catch((err) => console.error("vaccine check failed", err)), 60 * 60 * 1000);
  setInterval(() => runAppointmentCheck().catch((err) => console.error("appointment check failed", err)), 15 * 60 * 1000);
}
