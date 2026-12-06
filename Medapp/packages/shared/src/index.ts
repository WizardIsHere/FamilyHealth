import { z } from "zod";

// ---- auth ----
export const RegisterInput = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  name: z.string().min(1).max(100),
});
export type RegisterInput = z.infer<typeof RegisterInput>;

export const LoginInput = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof LoginInput>;

export const RefreshInput = z.object({
  refreshToken: z.string().min(1),
});
export type RefreshInput = z.infer<typeof RefreshInput>;

export const ForgotPasswordInput = z.object({ email: z.string().email() });
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordInput>;

export const ResetPasswordInput = z.object({
  token: z.string().min(1),
  password: z.string().min(8, "Password must be at least 8 characters"),
});
export type ResetPasswordInput = z.infer<typeof ResetPasswordInput>;

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; name: string };
};

// ---- families & members ----
export const Role = z.enum(["ADMIN", "CAREGIVER", "MEMBER"]);
export type Role = z.infer<typeof Role>;

export const Sex = z.enum(["MALE", "FEMALE", "OTHER"]);
export type Sex = z.infer<typeof Sex>;

export const CreateFamilyInput = z.object({
  name: z.string().min(1).max(100),
});
export type CreateFamilyInput = z.infer<typeof CreateFamilyInput>;

// "<figure>:<skin tone>", e.g. "old_woman:medium". The app owns the list of figures.
export const AvatarStyle = z.string().regex(/^[a-z_]+:[a-z-]+$/, "Unknown avatar").max(48);

export const CreateMemberInput = z.object({
  name: z.string().min(1).max(100),
  dob: z.string().date(), // YYYY-MM-DD
  sex: Sex,
  relation: z.string().min(1).max(50), // "Mother", "Son", ...
  timezone: z.string().min(1).max(64).optional(), // IANA, defaults to Asia/Kolkata
  avatarStyle: AvatarStyle.optional(),
  consent: z.literal(true, {
    errorMap: () => ({ message: "Consent is required to add a member" }),
  }),
});
export type CreateMemberInput = z.infer<typeof CreateMemberInput>;

export const UpdateMemberInput = z
  .object({
    name: z.string().min(1).max(100),
    dob: z.string().date(),
    sex: Sex,
    relation: z.string().min(1).max(50),
    avatarStyle: AvatarStyle.nullable(), // null resets to the look picked from age and sex
  })
  .partial();
export type UpdateMemberInput = z.infer<typeof UpdateMemberInput>;

export type MemberProfileDto = {
  id: string;
  familyId: string;
  name: string;
  dob: string;
  sex: Sex;
  relation: string;
  isManaged: boolean;
  timezone: string;
  avatarStyle: string | null;
};

export const CreateInviteInput = z.object({
  // Link the invitee to an existing profile: they get MEMBER access to that profile only.
  memberId: z.string().min(1).optional(),
});
export type CreateInviteInput = z.infer<typeof CreateInviteInput>;

export type FamilyDto = {
  id: string;
  name: string;
  role: Role; // caller's role in this family
  myMemberId: string | null; // profile linked to the caller (MEMBER role), if any
  members: MemberProfileDto[];
};

// ---- medications ----
export const CreateMedicationInput = z.object({
  name: z.string().min(1).max(100),
  strength: z.string().max(50).optional(),
  form: z.string().max(50).optional(),
  instructions: z.string().max(300).optional(),
  timesOfDay: z.array(z.string().regex(/^\d{2}:\d{2}$/)).min(1),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).default([]),
  quantity: z.number().int().min(1).default(1),
  pillsRemaining: z.number().int().min(0).optional(),
  refillByDate: z.string().date().optional(),
});
export type CreateMedicationInput = z.infer<typeof CreateMedicationInput>;

export const UpdateMedicationInput = z
  .object({
    name: z.string().min(1).max(100),
    strength: z.string().max(50).nullable(),
    form: z.string().max(50).nullable(),
    instructions: z.string().max(300).nullable(),
    timesOfDay: z.array(z.string().regex(/^\d{2}:\d{2}$/)).min(1),
    daysOfWeek: z.array(z.number().int().min(0).max(6)),
    quantity: z.number().int().min(1),
    pillsRemaining: z.number().int().min(0),
    refillByDate: z.string().date().nullable(),
  })
  .partial();
export type UpdateMedicationInput = z.infer<typeof UpdateMedicationInput>;

export const DoseStatus = z.enum(["PENDING", "TAKEN", "MISSED", "SKIPPED"]);
export type DoseStatus = z.infer<typeof DoseStatus>;

export type RefillDto = { pillsRemaining: number; refillByDate: string | null } | null;

export type MedicationDto = {
  id: string;
  memberId: string;
  name: string;
  strength: string | null;
  form: string | null;
  instructions: string | null;
  active: boolean;
  timesOfDay: string[];
  daysOfWeek: number[];
  quantity: number;
  refill: RefillDto;
};

export const RegisterPushTokenInput = z.object({
  expoToken: z.string().min(1),
});
export type RegisterPushTokenInput = z.infer<typeof RegisterPushTokenInput>;

// Taking or skipping a dose. takenAt is when it was really taken, for a dose marked late;
// self means the person marked it themselves (Member Mode), not a caregiver.
export const DoseActionInput = z.object({
  takenAt: z.string().datetime({ offset: true }).optional(),
  note: z.string().trim().max(200).optional(),
  self: z.boolean().optional(),
});
export type DoseActionInput = z.infer<typeof DoseActionInput>;

// Correcting a dose already marked: the time it was taken, or its note (null clears it).
export const UpdateDoseInput = z.object({
  takenAt: z.string().datetime({ offset: true }).optional(),
  note: z.string().trim().max(200).nullable().optional(),
});
export type UpdateDoseInput = z.infer<typeof UpdateDoseInput>;

export type DoseDto = {
  id: string;
  medicationId: string;
  medicationName: string;
  strength: string | null;
  form?: string | null; // Tablet, Syrup, Drops... picks the medicine's picture
  instructions?: string | null; // "After food" — read aloud and shown in reminders
  dueAt: string;
  status: DoseStatus;
  takenAt: string | null;
  quantity?: number;
  /** Projected from the schedule for a future day; not actionable yet. */
  planned?: boolean;
  /** Name of the caregiver who marked it; null when the person marked it themselves. */
  markedBy?: string | null;
  note?: string | null;
};

// ---- adherence (a month of doses per person) ----
export type AdherenceDayDto = { date: string; total: number; taken: number; missed: number; skipped: number };
export type AdherenceDto = {
  month: string; // YYYY-MM
  today: string; // YYYY-MM-DD in the member's timezone
  days: AdherenceDayDto[]; // only days that had doses, up to today
};

// ---- overview (caregiver home: today across everyone) ----
export type Severity = "red" | "amber" | "green";

export type AlertKind = "MISSED_DOSE" | "REFILL_LOW" | "VACCINE_DUE" | "VACCINE_OVERDUE" | "LAB_FLAG";

export type AlertDto = {
  id: string;
  kind: AlertKind;
  severity: Exclude<Severity, "green">;
  memberId: string;
  memberName: string;
  title: string;
  detail: string;
  /** id of the dose, medication, vaccination or report the alert is about */
  targetId: string;
};

export type OverviewDoseDto = DoseDto & { memberId: string; memberName: string };

export type StockDto = {
  medicationId: string;
  memberId: string;
  memberName: string;
  name: string;
  strength: string | null;
  pillsRemaining: number;
  perDay: number;
  daysLeft: number | null;
};

export type MemberSummaryDto = MemberProfileDto & {
  familyName: string;
  role: Role; // caller's role in this member's family
  status: Severity;
  dosesToday: { total: number; taken: number; missed: number };
};

export type OverviewDto = {
  date: string; // YYYY-MM-DD the doses belong to
  today: string; // YYYY-MM-DD "today" in the family's timezone
  members: MemberSummaryDto[];
  doses: OverviewDoseDto[];
  alerts: AlertDto[];
  stock: StockDto[];
};

// ---- lab reports ----
export const UploadReportInput = z.object({
  fileBase64: z.string().min(1).max(14_000_000, "File is too large (10 MB max)"),
  fileType: z.enum(["pdf", "image"]),
});
export type UploadReportInput = z.infer<typeof UploadReportInput>;

export const ReportStatus = z.enum(["UPLOADED", "PROCESSING", "READY", "FAILED"]);
export type ReportStatus = z.infer<typeof ReportStatus>;

export const LabFlag = z.enum(["NORMAL", "HIGH", "LOW", "CRITICAL", "UNKNOWN"]);
export type LabFlag = z.infer<typeof LabFlag>;

export type LabResultDto = {
  testName: string;
  value: string;
  valueNum: number | null;
  unit: string | null;
  refLow: number | null;
  refHigh: number | null;
  flag: LabFlag;
};

export type TrendDto = {
  testName: string;
  points: { date: string; value: number; unit: string | null }[];
};

export type LabReportDto = {
  id: string;
  memberId: string;
  status: ReportStatus;
  reportDate: string | null;
  createdAt: string;
  results: LabResultDto[];
  summary: string | null;
};

// ---- vaccinations ----
export const VaxStatus = z.enum(["UPCOMING", "GIVEN"]);
export type VaxStatus = z.infer<typeof VaxStatus>;

export type VaccinationDto = {
  id: string;
  memberId: string;
  vaccineCode: string;
  vaccineName: string;
  dueDate: string;
  givenDate: string | null;
  status: VaxStatus;
  overdue: boolean;
};
