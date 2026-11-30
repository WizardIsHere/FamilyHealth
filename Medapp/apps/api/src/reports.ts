import { Router } from "express";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { UploadReportInput } from "@familyhealth/shared";
import type { LabReportDto, LabFlag } from "@familyhealth/shared";
import { prisma } from "./db.js";
import { requireAuth, requireMemberRole } from "./middleware.js";
import { extractLabResults, summarizeLabResults } from "./gemini.js";

// ponytail: local disk instead of the S3 bucket PLAN.md specs — no cloud creds in dev.
// Swap writeFile/readFile below for S3 PutObject/presigned-GET when deploying.
const UPLOAD_DIR = path.join(import.meta.dirname, "..", "uploads");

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
    const input = UploadReportInput.safeParse(req.body);
    if (!input.success) return res.status(400).json({ error: input.error.issues[0].message });

    const ext = input.data.fileType === "pdf" ? "pdf" : "jpg";
    const fileKey = `${randomUUID()}.${ext}`;
    await mkdir(UPLOAD_DIR, { recursive: true });
    await writeFile(path.join(UPLOAD_DIR, fileKey), Buffer.from(input.data.fileBase64, "base64"));

    const report = await prisma.labReport.create({
      data: {
        memberId: String(req.params.memberId),
        uploadedBy: req.userId,
        fileKey,
        fileType: input.data.fileType,
        status: "UPLOADED",
      },
    });

    analyzeReport(report.id).catch((err) => console.error("report analysis failed", report.id, err));
    res.status(201).json(toReportDto({ ...report, results: [], aiSummary: null }));
  }
);

// Pure SQL over LabResult, grouped by test name — no AI involved.
reportsRouter.get(
  "/members/:memberId/trends",
  requireMemberRole("ADMIN", "CAREGIVER", "MEMBER"),
  async (req, res) => {
    const results = await prisma.labResult.findMany({
      where: { report: { memberId: String(req.params.memberId), status: "READY" }, valueNum: { not: null } },
      include: { report: true },
      orderBy: { report: { createdAt: "asc" } },
    });
    const byTest = new Map<string, { date: string; value: number; unit: string | null }[]>();
    for (const r of results) {
      const points = byTest.get(r.testName) ?? [];
      points.push({
        date: r.report.reportDate?.toISOString().slice(0, 10) ?? r.report.createdAt.toISOString().slice(0, 10),
        value: r.valueNum as number,
        unit: r.unit,
      });
      byTest.set(r.testName, points);
    }
    res.json(Array.from(byTest, ([testName, points]) => ({ testName, points })));
  }
);

reportsRouter.get("/reports/:id", async (req, res) => {
  const report = await prisma.labReport.findUnique({
    where: { id: String(req.params.id) },
    include: { results: true, aiSummary: true, member: true },
  });
  if (!report) return res.status(404).json({ error: "Report not found" });
  const membership = await prisma.membership.findUnique({
    where: { userId_familyId: { userId: req.userId, familyId: report.member.familyId } },
  });
  if (!membership) return res.status(403).json({ error: "You don't have access to this family" });
  res.json(toReportDto(report));
});

async function analyzeReport(reportId: string) {
  const report = await prisma.labReport.findUniqueOrThrow({ where: { id: reportId }, include: { member: true } });
  await prisma.labReport.update({ where: { id: reportId }, data: { status: "PROCESSING" } });

  try {
    const fileBase64 = (await readFile(path.join(UPLOAD_DIR, report.fileKey))).toString("base64");
    const mimeType = report.fileType === "pdf" ? "application/pdf" : "image/jpeg";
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
      prisma.aiSummary.create({ data: { reportId, summaryText, model: "gemini-2.5-flash" } }),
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

// Deterministic, not AI: flag is computed from the numeric value vs. reference range.
function computeFlag(value: number | null, low: number | null, high: number | null): LabFlag {
  if (value === null || (low === null && high === null)) return "NORMAL";
  if (low !== null && value < low) return value < low * 0.7 ? "CRITICAL" : "LOW";
  if (high !== null && value > high) return value > high * 1.3 ? "CRITICAL" : "HIGH";
  return "NORMAL";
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
