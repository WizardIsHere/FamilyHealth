import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  OverviewDto,
  FamilyDto,
  DoseDto,
  MedicationDto,
  LabReportDto,
  TrendDto,
  VaccinationDto,
  MemberProfileDto,
} from "@familyhealth/shared";
import { api } from "./client";
import { useSession } from "../stores/session";

export const keys = {
  overview: (day: string) => ["overview", day] as const,
  families: ["families"] as const,
  doses: (memberId: string, day: string) => ["doses", memberId, day] as const,
  meds: (memberId: string) => ["medications", memberId] as const,
  reports: (memberId: string) => ["reports", memberId] as const,
  report: (id: string) => ["report", id] as const,
  trends: (memberId: string) => ["trends", memberId] as const,
  vax: (memberId: string) => ["vaccinations", memberId] as const,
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

/**
 * Take or skip a dose. Optimistic: every cached list containing the dose flips at
 * once, then everything dose-shaped refetches to pick up refill counts and alerts.
 */
export function useDoseAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: "take" | "skip" }) => api.post(`/doses/${id}/${action}`),
    onMutate: async ({ id, action }) => {
      const status = action === "take" ? ("TAKEN" as const) : ("SKIPPED" as const);
      const takenAt = action === "take" ? new Date().toISOString() : null;
      await qc.cancelQueries({ queryKey: ["overview"] });
      await qc.cancelQueries({ queryKey: ["doses"] });
      const snapshots = [
        ...qc.getQueriesData<OverviewDto>({ queryKey: ["overview"] }),
        ...qc.getQueriesData<DoseDto[]>({ queryKey: ["doses"] }),
      ];
      qc.setQueriesData<OverviewDto>({ queryKey: ["overview"] }, (old) =>
        old ? { ...old, doses: old.doses.map((d) => (d.id === id ? { ...d, status, takenAt } : d)) } : old
      );
      qc.setQueriesData<DoseDto[]>({ queryKey: ["doses"] }, (old) => old?.map((d) => (d.id === id ? { ...d, status, takenAt } : d)));
      return { snapshots };
    },
    onError: (_e, _v, ctx) => ctx?.snapshots.forEach(([key, data]) => qc.setQueryData(key, data)),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["overview"] });
      qc.invalidateQueries({ queryKey: ["doses"] });
      qc.invalidateQueries({ queryKey: ["medications"] });
    },
  });
}

export function useInvalidateAll() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}
