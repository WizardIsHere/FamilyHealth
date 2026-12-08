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
export const Role = z.enum(["ADMIN", "CAREGIVER", "MEMBER", "VIEWER"]);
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

// The language a person reads: Member Mode, read-aloud and the greeting speak it.
export const Lang = z.enum(["en", "hi"]);
export type Lang = z.infer<typeof Lang>;
export const UpdateLanguageInput = z.object({ language: Lang });
export type UpdateLanguageInput = z.infer<typeof UpdateLanguageInput>;

// What a stranger helping in an emergency, or a new doctor, needs to know first.
export const BloodGroup = z.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]);
export type BloodGroup = z.infer<typeof BloodGroup>;

export const EmergencyContact = z.object({
  name: z.string().trim().min(1, "Write the contact's name").max(60),
  relation: z.string().trim().max(40).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9][0-9 ()-]{5,19}$/, "Check the phone number: digits, with + and the country code if it's not Indian"),
});
export type EmergencyContact = z.infer<typeof EmergencyContact>;

export const UpdateMedicalInput = z
  .object({
    bloodGroup: BloodGroup.nullable(),
    allergies: z.string().trim().max(300).nullable(),
    conditions: z.string().trim().max(300).nullable(),
    contacts: z.array(EmergencyContact).max(3, "Up to three contacts"),
  })
  .partial();
export type UpdateMedicalInput = z.infer<typeof UpdateMedicalInput>;

export type MedicalInfoDto = {
  bloodGroup: BloodGroup | null;
  /** null: nobody has said; "" is never stored. */
  allergies: string | null;
  conditions: string | null;
  contacts: EmergencyContact[];
};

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
  /** What Member Mode and read-aloud speak to this person. */
  language: Lang;
  /** Present on the family's member list; the overview leaves it out. */
  medical?: MedicalInfoDto;
};

export const CreateInviteInput = z.object({
  // Link the invitee to an existing profile: they get MEMBER access to that profile only.
  memberId: z.string().min(1).optional(),
  // Without a profile: a caregiver (default) or someone who can only look.
  role: z.enum(["CAREGIVER", "VIEWER"]).optional(),
});
export type CreateInviteInput = z.infer<typeof CreateInviteInput>;

/** Who can change a login's role: caregivers, viewers and admins swap among themselves. */
export const UpdateRoleInput = z.object({ role: z.enum(["ADMIN", "CAREGIVER", "VIEWER"]) });
export type UpdateRoleInput = z.infer<typeof UpdateRoleInput>;

export type PersonDto = {
  membershipId: string;
  name: string;
  email: string;
  role: Role;
  /** For a MEMBER login: the profile it belongs to. */
  memberName: string | null;
  isMe: boolean;
};
export type PendingInviteDto = { code: string; role: Role; memberName: string | null; expiresAt: string };
export type PeopleDto = { people: PersonDto[]; invites: PendingInviteDto[] };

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

// ---- readings (blood pressure, blood sugar) ----
export const ReadingKind = z.enum(["BP", "SUGAR"]);
export type ReadingKind = z.infer<typeof ReadingKind>;

export const SugarContext = z.enum(["FASTING", "AFTER_MEAL", "RANDOM"]);
export type SugarContext = z.infer<typeof SugarContext>;

const readingCommon = {
  takenAt: z.string().datetime({ offset: true }).optional(), // defaults to now
  note: z.string().trim().max(200).optional(),
  self: z.boolean().optional(), // the person wrote it down themselves (Member Mode)
};
export const CreateReadingInput = z
  .discriminatedUnion("kind", [
    z.object({
      kind: z.literal("BP"),
      systolic: z.number().int().min(60, "That top number looks too low").max(260, "That top number looks too high"),
      diastolic: z.number().int().min(30, "That bottom number looks too low").max(180, "That bottom number looks too high"),
      pulse: z.number().int().min(30).max(220).optional(),
      ...readingCommon,
    }),
    z.object({
      kind: z.literal("SUGAR"),
      sugar: z.number().int().min(20, "That value looks too low").max(600, "That value looks too high"), // mg/dL
      context: z.enum(SugarContext.options, { errorMap: () => ({ message: "Say when it was taken: fasting, after a meal, or another time" }) }),
      ...readingCommon,
    }),
  ])
  .superRefine((r, ctx) => {
    if (r.kind === "BP" && r.systolic <= r.diastolic)
      ctx.addIssue({ code: "custom", path: ["diastolic"], message: "The top number is always the bigger one" });
  });
export type CreateReadingInput = z.infer<typeof CreateReadingInput>;

export type ReadingFlag = "VERY_LOW" | "LOW" | "NORMAL" | "HIGH" | "VERY_HIGH";

export type ReadingDto = {
  id: string;
  memberId: string;
  kind: ReadingKind;
  systolic: number | null;
  diastolic: number | null;
  pulse: number | null;
  sugar: number | null;
  context: SugarContext | null;
  takenAt: string;
  note: string | null;
  /** Who wrote it down, when it wasn't the person themselves. */
  recordedBy: string | null;
  flag: ReadingFlag;
};

/**
 * Where a reading sits against the usual adult targets. These are the general ones,
 * not a diagnosis: a doctor may set different targets for one person.
 *  - Blood pressure (ISH 2020): high from 140/90, very high from 180/120 (urgent),
 *    low under 90/60.
 *  - Blood sugar in mg/dL (ADA): low under 70, very low under 54; high over 130
 *    fasting or over 180 after a meal or at another time; very high from 300.
 */
export function readingFlag(r: { kind: ReadingKind; systolic?: number | null; diastolic?: number | null; sugar?: number | null; context?: SugarContext | null }): ReadingFlag {
  if (r.kind === "BP") {
    const sys = r.systolic ?? 0;
    const dia = r.diastolic ?? 0;
    if (sys >= 180 || dia >= 120) return "VERY_HIGH";
    if (sys >= 140 || dia >= 90) return "HIGH";
    if (sys < 90 || dia < 60) return "LOW";
    return "NORMAL";
  }
  const v = r.sugar ?? 0;
  if (v < 54) return "VERY_LOW";
  if (v < 70) return "LOW";
  if (v >= 300) return "VERY_HIGH";
  if (v > (r.context === "FASTING" ? 130 : 180)) return "HIGH";
  return "NORMAL";
}

// ---- appointments ----
export const CreateAppointmentInput = z.object({
  doctor: z.string().trim().min(1, "Write who the appointment is with").max(100),
  purpose: z.string().trim().max(120).optional(),
  place: z.string().trim().max(160).optional(),
  startsAt: z.string().datetime({ offset: true }),
  notes: z.string().trim().max(1000).optional(),
});
export type CreateAppointmentInput = z.infer<typeof CreateAppointmentInput>;

export const UpdateAppointmentInput = z
  .object({
    doctor: z.string().trim().min(1, "Write who the appointment is with").max(100),
    purpose: z.string().trim().max(120).nullable(),
    place: z.string().trim().max(160).nullable(),
    startsAt: z.string().datetime({ offset: true }),
    notes: z.string().trim().max(1000).nullable(),
  })
  .partial();
export type UpdateAppointmentInput = z.infer<typeof UpdateAppointmentInput>;

export type AppointmentDto = {
  id: string;
  memberId: string;
  memberName: string;
  doctor: string;
  purpose: string | null;
  place: string | null;
  startsAt: string;
  /** YYYY-MM-DD of startsAt in the member's timezone. */
  date: string;
  /** Questions to ask before the visit, what the doctor said after it. */
  notes: string | null;
};

// ---- overview (caregiver home: today across everyone) ----
export type Severity = "red" | "amber" | "green";

export type AlertKind = "MISSED_DOSE" | "REFILL_LOW" | "VACCINE_DUE" | "VACCINE_OVERDUE" | "LAB_FLAG" | "READING";

export type AlertDto = {
  id: string;
  kind: AlertKind;
  severity: Exclude<Severity, "green">;
  memberId: string;
  memberName: string;
  title: string;
  detail: string;
  /** id of the dose, medication, vaccination or report the alert is about; for READING, its kind (BP or SUGAR) */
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
  /** Appointments from a week before `date` to three weeks after, for the day view and the date strip. */
  appointments: AppointmentDto[];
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
