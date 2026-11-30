import express from "express";
import { authRouter } from "./auth.js";
import { accountRouter } from "./account.js";
import { familiesRouter, invitesRouter } from "./families.js";
import { medicationsRouter } from "./medications.js";
import { pushTokensRouter, runDoseCheck, runVaccineCheck } from "./notifications.js";
import { reportsRouter } from "./reports.js";
import { vaccinationsRouter } from "./vaccinations.js";

const app = express();
app.use(express.json({ limit: "15mb" })); // base64 lab report photos

// Dev-friendly CORS: the mobile app calls this API from Expo's web/dev origins.
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

app.get("/health", (_req, res) => res.json({ ok: true }));
app.use("/auth", authRouter);
app.use("/me", accountRouter);
app.use("/families", familiesRouter);
app.use("/invites", invitesRouter);
app.use(medicationsRouter);
app.use("/push-tokens", pushTokensRouter);
app.use(reportsRouter);
app.use(vaccinationsRouter);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong, please try again" });
});

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => console.log(`API on :${port}`));

// ponytail: in-process interval, not a real job queue — fine at this scale, swap for a
// proper scheduler (e.g. cron worker) if the API ever runs as multiple instances.
setInterval(() => runDoseCheck().catch((err) => console.error("dose check failed", err)), 5 * 60 * 1000);
setInterval(() => runVaccineCheck().catch((err) => console.error("vaccine check failed", err)), 60 * 60 * 1000);
