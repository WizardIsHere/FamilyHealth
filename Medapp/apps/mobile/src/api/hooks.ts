import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  AdherenceDto,
  OverviewDto,
  FamilyDto,
  DoseDto,
  MedicationDto,
  LabReportDto,
  TrendDto,
  VaccinationDto,
  MemberProfileDto,
  ReadingDto,
  ReadingKind,
  CreateReadingInput,
  AppointmentDto,
  CreateAppointmentInput,
  UpdateAppointmentInput,
  UpdateMedicalInput,
  PeopleDto,
  Role,
  Lang,
} from "@familyhealth/shared";
import { api } from "./client";
import { useSession } from "../stores/session";
import { useUndo } from "../stores/undo";
import { useOffline } from "../stores/offline";
import { isNetworkError } from "../lib/offlineQueue";

export const keys = {
  overview: (day: string) => ["overview", day] as const,
  families: ["families"] as const,
  doses: (memberId: string, day: string) => ["doses", memberId, day] as const,
  meds: (memberId: string) => ["medications", memberId] as const,
  reports: (memberId: string) => ["reports", memberId] as const,
  report: (id: string) => ["report", id] as const,
  trends: (memberId: string) => ["trends", memberId] as const,
  vax: (memberId: string) => ["vaccinations", memberId] as const,
  adherence: (memberId: string, month: string) => ["adherence", memberId, month] as const,
  readings: (memberId: string, kind: ReadingKind) => ["readings", memberId, kind] as const,
  appointments: (memberId: string) => ["appointments", memberId] as const,
};

export function useOverview(day: string) {
  const user = useSession((s) => s.user);
  return useQuery({
    queryKey: keys.overview(day),
    queryFn: () => api.get<OverviewDto>(`/overview?date=${day}`),
    enabled: !!user,
    placeholderData: (prev) => prev,
  });
}

export function useFamilies() {
  const user = useSession((s) => s.user);
  return useQuery({ queryKey: keys.families, queryFn: () => api.get<FamilyDto[]>("/families"), enabled: !!user });
}

/** Every profile the user can see, keyed by id, with its place in family order (which picks the marker colour). */
export function useMemberDirectory() {
  const families = useFamilies();
  const map = new Map<string, { member: MemberProfileDto; index: number }>();
  (families.data ?? []).flatMap((f) => f.members).forEach((m, index) => map.set(m.id, { member: m, index }));
  return map;
}

/** The member profile from the families list (already cached by most screens). */
export function useMember(memberId?: string) {
  const families = useFamilies();
  const member = families.data?.flatMap((f) => f.members).find((m) => m.id === memberId);
  const family = families.data?.find((f) => f.members.some((m) => m.id === memberId));
  return { member, family, isPending: families.isPending, isError: families.isError, refetch: families.refetch };
}

export function useMemberDoses(memberId: string | undefined, day: string) {
  return useQuery({
    queryKey: keys.doses(memberId ?? "", day),
    queryFn: () => api.get<DoseDto[]>(`/members/${memberId}/doses?date=${day}`),
    enabled: !!memberId,
    placeholderData: (prev) => prev,
  });
}

export function useMedications(memberId?: string) {
  return useQuery({ queryKey: keys.meds(memberId ?? ""), queryFn: () => api.get<MedicationDto[]>(`/members/${memberId}/medications`), enabled: !!memberId });
}

export function useReports(memberId?: string) {
  return useQuery({
    queryKey: keys.reports(memberId ?? ""),
    queryFn: () => api.get<LabReportDto[]>(`/members/${memberId}/reports`),
    enabled: !!memberId,
    refetchInterval: (q) => (q.state.data?.some((r) => r.status === "UPLOADED" || r.status === "PROCESSING") ? 3000 : false),
  });
}

export function useReport(reportId?: string) {
  return useQuery({
    queryKey: keys.report(reportId ?? ""),
    queryFn: () => api.get<LabReportDto>(`/reports/${reportId}`),
    enabled: !!reportId,
    refetchInterval: (q) => (q.state.data && (q.state.data.status === "UPLOADED" || q.state.data.status === "PROCESSING") ? 3000 : false),
  });
}

export function useTrends(memberId?: string) {
  return useQuery({ queryKey: keys.trends(memberId ?? ""), queryFn: () => api.get<TrendDto[]>(`/members/${memberId}/trends`), enabled: !!memberId });
}

export function useVaccinations(memberId?: string) {
  return useQuery({ queryKey: keys.vax(memberId ?? ""), queryFn: () => api.get<VaccinationDto[]>(`/members/${memberId}/vaccinations`), enabled: !!memberId });
}

/** A month of one person's doses, counted per day. month is "YYYY-MM". */
export function useAdherence(memberId: string | undefined, month: string) {
  return useQuery({
    queryKey: keys.adherence(memberId ?? "", month),
    queryFn: () => api.get<AdherenceDto>(`/members/${memberId}/adherence?month=${month}`),
    enabled: !!memberId,
    placeholderData: (prev) => prev,
  });
}

export type DoseAction = "take" | "skip" | "undo";

type DoseActionVars = { id: string; action: DoseAction; takenAt?: string; note?: string };

/** Everything that shows doses, refetched after one changes. */
export function refreshDoses(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ["overview"] });
  qc.invalidateQueries({ queryKey: ["doses"] });
  qc.invalidateQueries({ queryKey: ["medications"] });
  qc.invalidateQueries({ queryKey: ["adherence"] });
}

// The request in flight for each dose, so an Undo is sent only after the tap it reverses.
const inflight = new Map<string, Promise<unknown>>();

const NEXT_STATUS = { take: "TAKEN", skip: "SKIPPED", undo: "PENDING" } as const;

/** The dose's name from whichever cached list has it, for the Undo bar. */
function cachedDoseName(qc: ReturnType<typeof useQueryClient>, id: string) {
  const lists = [
    ...qc.getQueriesData<OverviewDto>({ queryKey: ["overview"] }).map(([, d]) => d?.doses ?? []),
    ...qc.getQueriesData<DoseDto[]>({ queryKey: ["doses"] }).map(([, d]) => d ?? []),
  ];
  for (const list of lists) {
    const d = list.find((x) => x.id === id);
    if (d) return d.medicationName;
  }
  return "Dose";
}

/**
 * Take, skip or undo a dose. Optimistic: every cached list containing the dose flips at
 * once, then everything dose-shaped refetches to pick up refill counts and alerts.
 * Taking or skipping offers Undo for a few seconds (components/UndoBar).
 */
export function useDoseAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, action, takenAt, note }: DoseActionVars) => {
      if (action === "undo") {
        await inflight.get(id)?.catch(() => {});
        if (useOffline.getState().remove(id)) return; // never left the phone: nothing to undo on the server
      }
      // In Member Mode the person is marking their own dose, whoever's account the phone uses.
      const self = useSession.getState().memberMode || undefined;
      const body = action === "undo" ? undefined : { takenAt, note: note || undefined, self };
      const request = api.post(`/doses/${id}/${action}`, body);
      inflight.set(id, request);
      try {
        return await request;
      } catch (e) {
        // No signal: keep the tap, with its real time, and send it when we're back online.
        if (action === "undo" || !isNetworkError(e)) throw e;
        useOffline.getState().add({ doseId: id, action, at: takenAt ?? new Date().toISOString(), note: note || undefined, self, name: cachedDoseName(qc, id) });
      } finally {
        if (inflight.get(id) === request) inflight.delete(id);
      }
    },
    onMutate: async ({ id, action, takenAt: at, note }) => {
      const status = NEXT_STATUS[action];
      const takenAt = action === "take" ? (at ?? new Date().toISOString()) : null;
      const marks = action === "undo" ? { markedBy: null, note: null } : note ? { note } : {};
      await qc.cancelQueries({ queryKey: ["overview"] });
      await qc.cancelQueries({ queryKey: ["doses"] });
      const snapshots = [
        ...qc.getQueriesData<OverviewDto>({ queryKey: ["overview"] }),
        ...qc.getQueriesData<DoseDto[]>({ queryKey: ["doses"] }),
      ];
      if (action !== "undo") {
        useUndo.getState().show(id, `${cachedDoseName(qc, id)} marked as ${action === "take" ? "taken" : "skipped"}`);
      }
      qc.setQueriesData<OverviewDto>({ queryKey: ["overview"] }, (old) =>
        old ? { ...old, doses: old.doses.map((d) => (d.id === id ? { ...d, status, takenAt, ...marks } : d)) } : old
      );
      qc.setQueriesData<DoseDto[]>({ queryKey: ["doses"] }, (old) => old?.map((d) => (d.id === id ? { ...d, status, takenAt, ...marks } : d)));
      return { snapshots };
    },
    onError: (_e, { id }, ctx) => {
      ctx?.snapshots.forEach(([key, data]) => qc.setQueryData(key, data));
      useUndo.getState().clear(id);
    },
    // Offline, a refetch would only fail; the optimistic state stays until the queue is sent.
    onSettled: () => {
      if (useOffline.getState().items.length === 0) refreshDoses(qc);
    },
  });
}

/** Corrects a dose already marked: when it was taken, or its note (null clears it). */
export function useUpdateDose() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; takenAt?: string; note?: string | null }) => api.patch<DoseDto>(`/doses/${id}`, body),
    onSettled: () => refreshDoses(qc),
  });
}

export function useInvalidateAll() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

/** Blood pressure or sugar readings, newest first, for the last `days` days. */
export function useReadings(memberId: string | undefined, kind: ReadingKind, days = 90) {
  return useQuery({
    queryKey: [...keys.readings(memberId ?? "", kind), days],
    queryFn: () => api.get<ReadingDto[]>(`/members/${memberId}/readings?kind=${kind}&days=${days}`),
    enabled: !!memberId,
    placeholderData: (prev) => prev,
  });
}

function refreshReadings(qc: ReturnType<typeof useQueryClient>, memberId: string) {
  qc.invalidateQueries({ queryKey: ["readings", memberId] });
  qc.invalidateQueries({ queryKey: ["overview"] }); // a reading out of range is an alert
}

export function useAddReading(memberId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateReadingInput) =>
      api.post<ReadingDto>(`/members/${memberId}/readings`, { ...input, self: useSession.getState().memberMode || undefined }),
    onSuccess: () => refreshReadings(qc, memberId),
  });
}

export function useDeleteReading(memberId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.del(`/readings/${id}`),
    onSuccess: () => refreshReadings(qc, memberId),
  });
}

/** Every appointment for one person, soonest first. */
export function useAppointments(memberId: string | undefined) {
  return useQuery({
    queryKey: keys.appointments(memberId ?? ""),
    queryFn: () => api.get<AppointmentDto[]>(`/members/${memberId}/appointments`),
    enabled: !!memberId,
  });
}

function refreshAppointments(qc: ReturnType<typeof useQueryClient>, memberId: string) {
  qc.invalidateQueries({ queryKey: keys.appointments(memberId) });
  qc.invalidateQueries({ queryKey: ["overview"] });
}

export function useSaveAppointment(memberId: string, appointmentId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateAppointmentInput | UpdateAppointmentInput) =>
      appointmentId
        ? api.patch<AppointmentDto>(`/appointments/${appointmentId}`, input)
        : api.post<AppointmentDto>(`/members/${memberId}/appointments`, input),
    onSuccess: () => refreshAppointments(qc, memberId),
  });
}

export function useDeleteAppointment(memberId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.del(`/appointments/${id}`),
    onSuccess: () => refreshAppointments(qc, memberId),
  });
}

/** Blood group, allergies, conditions and emergency contacts. */
export function useUpdateMedical(memberId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateMedicalInput) => api.patch<MemberProfileDto>(`/members/${memberId}/medical`, input),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.families }),
  });
}

/** The language Member Mode and read-aloud speak to this person; the switch shows at once. */
export function useSetMemberLanguage(memberId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (language: Lang) => api.patch<MemberProfileDto>(`/members/${memberId}/language`, { language }),
    onMutate: async (language) => {
      await qc.cancelQueries({ queryKey: keys.families });
      const before = qc.getQueryData<FamilyDto[]>(keys.families);
      qc.setQueryData<FamilyDto[]>(keys.families, (fs) =>
        fs?.map((f) => ({ ...f, members: f.members.map((m) => (m.id === memberId ? { ...m, language } : m)) }))
      );
      return { before };
    },
    onError: (_e, _l, ctx) => {
      if (ctx?.before) qc.setQueryData(keys.families, ctx.before);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.families }),
  });
}

/** Who has access to a family, and its pending invites (admins only). */
export function usePeople(familyId: string | undefined) {
  return useQuery({ queryKey: ["people", familyId], queryFn: () => api.get<PeopleDto>(`/families/${familyId}/people`), enabled: !!familyId });
}

function useRefreshPeople(familyId: string) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["people", familyId] });
}

export function useSetRole(familyId: string) {
  const refresh = useRefreshPeople(familyId);
  return useMutation({
    mutationFn: ({ membershipId, role }: { membershipId: string; role: Exclude<Role, "MEMBER"> }) => api.patch(`/families/${familyId}/people/${membershipId}`, { role }),
    onSuccess: refresh,
  });
}

export function useRemovePerson(familyId: string) {
  const refresh = useRefreshPeople(familyId);
  return useMutation({ mutationFn: (membershipId: string) => api.del(`/families/${familyId}/people/${membershipId}`), onSuccess: refresh });
}

export function useRevokeInvite(familyId: string) {
  const refresh = useRefreshPeople(familyId);
  return useMutation({ mutationFn: (code: string) => api.del(`/families/${familyId}/invites/${code}`), onSuccess: refresh });
}
