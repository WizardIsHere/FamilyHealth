import { Router } from "express";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { waitUntil } from "@vercel/functions";
import { UploadReportInput } from "@familyhealth/shared";
import type { LabReportDto, LabFlag } from "@familyhealth/shared";
import { prisma } from "./db.js";
import { requireAuth, requireMemberRole, checkMemberAccess } from "./middleware.js";
import { extractLabResults, summarizeLabResults, MODEL } from "./gemini.js";
import { computeFlag, normalizeTestName } from "./lib/lab.js";
import { detectFileType, MIME } from "./lib/files.js";
import { saveReportFile, readReportFile } from "./lib/storage.js";

export const reportsRouter = Router();
reportsRouter.use(requireAuth);

reportsRouter.get(
  "/members/:memberId/reports",
  requireMemberRole("ADMIN", "CAREGIVER", "MEMBER"),
  async (req, res) => {
    const reports = await prisma.labReport.findMany({
      where: { memberId: String(req.params.memberId) },
      include: { results: true, aiSummary: true },
      orderBy: { createdAt: "desc" },
    });
    res.json(reports.map(toReportDto));
  }
);

reportsRouter.post(
  "/members/:memberId/reports",
  requireMemberRole("ADMIN", "CAREGIVER"),
  async (req, res) => {
    // The public demo never stores strangers' medical photos or sends them to Gemini.
    if (process.env.DEMO_MODE === "1") return res.status(403).json({ error: "Uploading reports is turned off in this demo" });
    const input = UploadReportInput.safeParse(req.body);
    if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });

    const buf = Buffer.from(input.data.fileBase64, "base64");
    // Trust the bytes, not the client's claim about the type.
    const detected = detectFileType(buf);
    if (!detected) return res.status(400).json({ error: "Only PDF, JPEG or PNG files are supported" });
    const fileKey = `${randomUUID()}.${detected === "jpeg" ? "jpg" : detected}`;
    await saveReportFile(fileKey, buf, MIME[detected]);

    const report = await prisma.labReport.create({
      data: {
        memberId: String(req.params.memberId),
        uploadedBy: req.userId,
        fileKey,
        fileType: detected === "pdf" ? "pdf" : "image",
        status: "UPLOADED",
      },
    });

    // Reply now and read the report in the background. On Vercel, waitUntil keeps the
    // function alive until the analysis finishes; elsewhere the process simply carries on.
    waitUntil(analyzeReport(report.id).catch((err) => console.error("report analysis failed", report.id, err)));
    res.status(201).json(toReportDto({ ...report, results: [], aiSummary: null }));
  }
);

// Grouped by normalized test name ("HbA1c" == "Hb A1c"), ordered by report date.
reportsRouter.get(
  "/members/:memberId/trends",
  requireMemberRole("ADMIN", "CAREGIVER", "MEMBER"),
  async (req, res) => {
    const results = await prisma.labResult.findMany({
      where: { report: { memberId: String(req.params.memberId), status: "READY" }, valueNum: { not: null } },
      include: { report: true },
    });
    const dateOf = (r: (typeof results)[number]) => r.report.reportDate ?? r.report.createdAt;
    results.sort((a, b) => dateOf(a).getTime() - dateOf(b).getTime());

    const byTest = new Map<string, { testName: string; points: { date: string; value: number; unit: string | null }[] }>();
    for (const r of results) {
      const key = normalizeTestName(r.testName);
      const series = byTest.get(key) ?? { testName: r.testName, points: [] };
      series.points.push({ date: dateOf(r).toISOString().slice(0, 10), value: r.valueNum as number, unit: r.unit });
      byTest.set(key, series);
    }
    res.json(Array.from(byTest.values()));
  }
);

reportsRouter.get("/reports/:id", async (req, res) => {
  const report = await prisma.labReport.findUnique({
    where: { id: String(req.params.id) },
    include: { results: true, aiSummary: true, member: true },
  });
  if (!report) return res.status(404).json({ error: "Report not found" });
  const access = await checkMemberAccess(req.userId, report.memberId, ["ADMIN", "CAREGIVER", "MEMBER"]);
  if (!access.ok) return res.status(access.status).json({ error: access.error });
  res.json(toReportDto(report));
});

// Re-runs reports left UPLOADED/PROCESSING by a crash, a restart or a function timeout.
// Only reports untouched for `staleMs` count as stuck, and each is claimed (updatedAt
// bumped) before it is retried, so two overlapping runs never analyse the same report.
export async function resumePendingReports(staleMs = 0) {
  const cutoff = new Date(Date.now() - staleMs);
  const stuck = await prisma.labReport.findMany({
    where: { status: { in: ["UPLOADED", "PROCESSING"] }, updatedAt: { lte: cutoff } },
    select: { id: true, updatedAt: true },
  });
  const runs: Promise<void>[] = [];
  for (const { id, updatedAt } of stuck) {
    const { count } = await prisma.labReport.updateMany({ where: { id, updatedAt }, data: { status: "PROCESSING" } });
    if (count === 1) runs.push(analyzeReport(id).catch((err) => console.error("resume failed", id, err)));
  }
  await Promise.all(runs);
  return runs.length;
}

async function analyzeReport(reportId: string) {
  const report = await prisma.labReport.findUniqueOrThrow({ where: { id: reportId }, include: { member: true } });
  await prisma.labReport.update({ where: { id: reportId }, data: { status: "PROCESSING" } });

  try {
    const fileBase64 = (await readReportFile(report.fileKey)).toString("base64");
    const ext = path.extname(report.fileKey).slice(1);
    const mimeType = MIME[ext === "pdf" ? "pdf" : ext === "png" ? "png" : "jpeg"];
    const extraction = await extractLabResults(fileBase64, mimeType);

    const results = extraction.results.map((r) => ({
      testName: r.test_name,
      value: r.value,
      valueNum: r.value_num,
      unit: r.unit,
      refLow: r.ref_low,
      refHigh: r.ref_high,
      flag: computeFlag(r.value_num, r.ref_low, r.ref_high),
    }));

    const activeMeds = await prisma.medication.findMany({
      where: { memberId: report.memberId, active: true },
      select: { name: true },
    });
    const ageYears = Math.floor((Date.now() - report.member.dob.getTime()) / (365.25 * 24 * 3600 * 1000));
    const summaryText = await summarizeLabResults(
      results,
      { age: ageYears, sex: report.member.sex },
      activeMeds.map((m) => m.name)
    );

    await prisma.$transaction([
      prisma.labResult.createMany({ data: results.map((r) => ({ ...r, reportId })) }),
      prisma.aiSummary.create({ data: { reportId, summaryText, model: MODEL } }),
      prisma.labReport.update({
        where: { id: reportId },
        data: { status: "READY", reportDate: extraction.report_date ? new Date(extraction.report_date) : undefined },
      }),
    ]);
  } catch (err) {
    console.error("analyzeReport failed", reportId, err);
    await prisma.labReport.update({ where: { id: reportId }, data: { status: "FAILED" } });
  }
}

type ReportRow = {
  id: string;
  memberId: string;
  status: "UPLOADED" | "PROCESSING" | "READY" | "FAILED";
  reportDate: Date | null;
  createdAt: Date;
  results: { testName: string; value: string; valueNum: number | null; unit: string | null; refLow: number | null; refHigh: number | null; flag: LabFlag }[];
  aiSummary: { summaryText: string } | null;
};

function toReportDto(r: ReportRow): LabReportDto {
  return {
    id: r.id,
    memberId: r.memberId,
    status: r.status,
    reportDate: r.reportDate?.toISOString().slice(0, 10) ?? null,
    createdAt: r.createdAt.toISOString(),
    results: r.results,
    summary: r.aiSummary?.summaryText ?? null,
  };
}
