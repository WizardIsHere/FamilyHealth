import { router, useLocalSearchParams } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { DoseDto } from "@familyhealth/shared";
import { api } from "../api/client";
import { useSession } from "../stores/session";
import { Screen, Title, Body, Button, Card, StatusBadge } from "../ui";

const STATUS_MAP = {
  PENDING: { status: "amber", label: "Due" },
  TAKEN: { status: "green", label: "Taken" },
  MISSED: { status: "red", label: "Missed" },
  SKIPPED: { status: "red", label: "Skipped" },
} as const;

// Member Mode home: today only, big targets, no nested navigation.
export default function Today() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const { setMemberMode } = useSession();
  const qc = useQueryClient();

  const doses = useQuery({
    queryKey: ["doses", memberId],
    queryFn: () => api.get<DoseDto[]>(`/members/${memberId}/doses/today`),
    enabled: !!memberId,
  });

  const takeDose = useMutation({
    mutationFn: (id: string) => api.post(`/doses/${id}/take`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["doses", memberId] }),
  });

  return (
    <Screen>
      <Title>Today</Title>
      {doses.isPending && <Body muted>Loading...</Body>}
      {doses.data?.length === 0 && (
        <Card>
          <Body muted>No medicines scheduled yet.</Body>
          <Body muted>When your family adds your medicines, they will show up here.</Body>
        </Card>
      )}
      {doses.data?.map((dose) => {
        const time = new Date(dose.dueAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        const { status, label } = STATUS_MAP[dose.status];
        return (
          <Card key={dose.id}>
            <Body>
              {dose.medicationName}
              {dose.strength ? ` · ${dose.strength}` : ""}
            </Body>
            <Body muted>{time}</Body>
            <StatusBadge status={status} label={label} />
            {dose.status === "PENDING" && (
              <Button
                label="Mark as taken"
                icon="checkmark-circle"
                big
                onPress={() => takeDose.mutate(dose.id)}
                loading={takeDose.isPending && takeDose.variables === dose.id}
              />
            )}
          </Card>
        );
      })}
      <Button
        label="Exit Member Mode"
        variant="secondary"
        icon="arrow-back"
        onPress={() => {
          setMemberMode(false);
          router.replace("/dashboard");
        }}
      />
    </Screen>
  );
}
