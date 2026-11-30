import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { VaccinationDto } from "@familyhealth/shared";
import { api } from "../api/client";
import { ShieldIllustration } from "../components/illustrations";
import { space } from "../theme/tokens";
import { Screen, Title, Body, Button, Card, StatusBadge } from "../ui";

export default function Vaccinations() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const qc = useQueryClient();

  const vax = useQuery({
    queryKey: ["vaccinations", memberId],
    queryFn: () => api.get<VaccinationDto[]>(`/members/${memberId}/vaccinations`),
  });

  const markGiven = useMutation({
    mutationFn: (id: string) => api.patch(`/vaccinations/${id}`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["vaccinations", memberId] }),
  });

  return (
    <Screen>
      <Title>Vaccinations</Title>

      {vax.isPending && <Body muted>Loading...</Body>}
      {vax.data?.length === 0 && (
        <Card>
          <View style={{ alignItems: "center", paddingVertical: space(2) }}>
            <ShieldIllustration size={80} />
            <Body muted style={{ textAlign: "center", marginTop: space(2) }}>
              No vaccination schedule for this member (schedule applies to children under 18).
            </Body>
          </View>
        </Card>
      )}
      {vax.data?.map((v) => (
        <Card key={v.id}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View style={{ flex: 1 }}>
              <Body>{v.vaccineName}</Body>
              <Body muted>{v.status === "GIVEN" ? `Given ${v.givenDate}` : `Due ${v.dueDate}`}</Body>
            </View>
            <StatusBadge
              status={v.status === "GIVEN" ? "green" : v.overdue ? "red" : "amber"}
              label={v.status === "GIVEN" ? "Given" : v.overdue ? "Overdue" : "Upcoming"}
            />
          </View>
          {v.status === "UPCOMING" && (
            <Button
              label="Mark as given"
              variant="secondary"
              icon="checkmark-circle"
              onPress={() => markGiven.mutate(v.id)}
              loading={markGiven.isPending && markGiven.variables === v.id}
            />
          )}
        </Card>
      ))}
    </Screen>
  );
}
