import { View, Pressable } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { MedicationDto, LabReportDto, TrendDto } from "@familyhealth/shared";
import { api } from "../api/client";
import { TrendChart } from "../components/TrendChart";
import { EmptyTrayIllustration } from "../components/illustrations";
import { space } from "../theme/tokens";
import { Screen, SectionHeading, Body, Button, Card, StatusBadge } from "../ui";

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
