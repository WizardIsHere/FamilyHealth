import { useState } from "react";
import { View, Pressable } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { MedicationDto, LabReportDto, TrendDto, FamilyDto } from "@familyhealth/shared";
import { api } from "../api/client";
import { TrendChart } from "../components/TrendChart";
import { EmptyTrayIllustration } from "../components/illustrations";
import { space } from "../theme/tokens";
import { Screen, SectionHeading, Body, Button, Card, StatusBadge, Title } from "../ui";
import { Avatar3D } from "../components/Avatar3D";

const REPORT_STATUS = {
  UPLOADED: { status: "amber", label: "Analyzing..." },
  PROCESSING: { status: "amber", label: "Analyzing..." },
  READY: { status: "green", label: "Ready" },
  FAILED: { status: "red", label: "Couldn't read this report" },
} as const;

function EmptyState({ text }: { text: string }) {
  return (
    <Card>
      <View style={{ alignItems: "center", paddingVertical: space(2) }}>
        <EmptyTrayIllustration size={72} />
        <Body muted style={{ textAlign: "center", marginTop: space(2) }}>
          {text}
        </Body>
      </View>
    </Card>
  );
}

export default function MemberDetail() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const qc = useQueryClient();

  const families = useQuery({ queryKey: ["families"], queryFn: () => api.get<FamilyDto[]>("/families") });
  const profile = families.data?.flatMap((f) => f.members).find((m) => m.id === memberId);

  const family = families.data?.find((f) => f.members.some((m) => m.id === memberId));
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const invite = useMutation({
    mutationFn: () => api.post<{ code: string }>(`/families/${family!.id}/invites`, { memberId }),
    onSuccess: (r) => setInviteCode(r.code),
  });

  const meds = useQuery({
    queryKey: ["medications", memberId],
    queryFn: () => api.get<MedicationDto[]>(`/members/${memberId}/medications`),
  });

  const reports = useQuery({
    queryKey: ["reports", memberId],
    queryFn: () => api.get<LabReportDto[]>(`/members/${memberId}/reports`),
    refetchInterval: (query) => (query.state.data?.some((r) => r.status !== "READY" && r.status !== "FAILED") ? 3000 : false),
  });

  const trends = useQuery({
    queryKey: ["trends", memberId],
    queryFn: () => api.get<TrendDto[]>(`/members/${memberId}/trends`),
  });

  const removeMed = useMutation({
    mutationFn: (id: string) => api.del(`/medications/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["medications", memberId] }),
  });

  return (
    <Screen>
      {profile && (
        <View style={{ alignItems: "center", gap: space(2), marginBottom: space(2) }}>
          <Avatar3D member={profile} size={140} />
          <Title>{profile.name}</Title>
          <Body muted>{profile.relation}</Body>
        </View>
      )}

      {family?.role === "ADMIN" && (
        <Card>
          {inviteCode ? (
            <Body>Share this code (valid 7 days): {inviteCode}. They will only see {profile?.name ?? "their"} health data.</Body>
          ) : (
            <Button
              label={`Let ${profile?.name ?? "this person"} log in`}
              variant="secondary"
              icon="key"
              onPress={() => invite.mutate()}
              loading={invite.isPending}
            />
          )}
        </Card>
      )}

      <SectionHeading icon="medkit">Medications</SectionHeading>

      {meds.isPending && <Body muted>Loading...</Body>}
      {meds.data?.length === 0 && <EmptyState text="No medications added yet." />}
      {meds.data?.map((med) => (
        <Card key={med.id}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <View style={{ flex: 1 }}>
              <Body>
                {med.name}
                {med.strength ? ` · ${med.strength}` : ""}
              </Body>
              <Body muted>{med.timesOfDay.join(", ")}</Body>
              {med.instructions && <Body muted>{med.instructions}</Body>}
            </View>
            {med.refill && (
              <StatusBadge
                status={med.refill.pillsRemaining <= 5 ? "red" : "green"}
                label={`${med.refill.pillsRemaining} left`}
              />
            )}
          </View>
          <Button
            label="Remove"
            variant="secondary"
            icon="trash"
            onPress={() => removeMed.mutate(med.id)}
            loading={removeMed.isPending && removeMed.variables === med.id}
          />
        </Card>
      ))}

      <Button
        label="Add medication"
        icon="add-circle"
        onPress={() => router.push({ pathname: "/add-medication", params: { memberId } })}
      />
      <Button
        label="View Today (Member Mode preview)"
        variant="secondary"
        icon="eye"
        onPress={() => router.push({ pathname: "/today", params: { memberId } })}
      />
      <Button
        label="Vaccinations"
        variant="secondary"
        icon="shield-checkmark"
        onPress={() => router.push({ pathname: "/vaccinations", params: { memberId } })}
      />

      <SectionHeading icon="document-text">Lab reports</SectionHeading>
      {reports.data?.length === 0 && <EmptyState text="No reports uploaded yet." />}
      {reports.data?.map((r) => {
        const { status, label } = REPORT_STATUS[r.status];
        return (
          <Pressable key={r.id} onPress={() => router.push({ pathname: "/report", params: { reportId: r.id } })}>
            <Card>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Body>{r.reportDate ?? new Date(r.createdAt).toLocaleDateString()}</Body>
                <StatusBadge status={status} label={label} />
              </View>
            </Card>
          </Pressable>
        );
      })}
      <Button
        label="Upload report"
        icon="cloud-upload"
        variant="secondary"
        onPress={() => router.push({ pathname: "/upload-report", params: { memberId } })}
      />

      {trends.data && trends.data.length > 0 && (
        <>
          <SectionHeading icon="trending-up">Trends</SectionHeading>
          {trends.data.map((series) => (
            <TrendChart key={series.testName} series={series} />
          ))}
        </>
      )}
    </Screen>
  );
}
