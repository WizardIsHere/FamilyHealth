import { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { FamilyDto } from "@familyhealth/shared";
import { api } from "../api/client";
import { useSession } from "../stores/session";
import { usePushToken } from "../hooks/usePushToken";
import { useTheme } from "../theme/useTheme";
import { space, minTouch } from "../theme/tokens";
import { FamilyEmblem } from "../components/illustrations";
import { Screen, Title, Body, Button, Card, Field, ErrorText, StatusBadge } from "../ui";
import { Avatar3D } from "../components/Avatar3D";

export default function Dashboard() {
  const { t, font } = useTheme();
  const { user, signOut } = useSession();
  usePushToken(!!user);
  const qc = useQueryClient();
  const [newFamilyName, setNewFamilyName] = useState("");

  const families = useQuery({
    queryKey: ["families"],
    queryFn: () => api.get<FamilyDto[]>("/families"),
    enabled: !!user,
  });

  const createFamily = useMutation({
    mutationFn: (name: string) => api.post<FamilyDto>("/families", { name }),
    onSuccess: () => {
      setNewFamilyName("");
      qc.invalidateQueries({ queryKey: ["families"] });
    },
  });

  if (!user) return null;

  return (
    <Screen>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space(3) }}>
          <FamilyEmblem size={40} />
          <Title>Family</Title>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space(4) }}>
          <Pressable
            onPress={() => router.push("/settings")}
            accessibilityRole="button"
            accessibilityLabel="Settings"
            hitSlop={8}
            style={{ minHeight: minTouch, minWidth: minTouch, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ color: t.textMuted, fontFamily: font.medium }}>Settings</Text>
          </Pressable>
          <Pressable
            onPress={async () => {
              await signOut();
              router.replace("/login");
            }}
            accessibilityRole="button"
            accessibilityLabel="Log out"
            hitSlop={8}
            style={{ minHeight: minTouch, minWidth: minTouch, alignItems: "center", justifyContent: "center" }}
          >
            <Text style={{ color: t.textMuted, fontFamily: font.medium }}>Log out</Text>
          </Pressable>
        </View>
      </View>

      {families.isPending && <Body muted>Loading your families...</Body>}
      {families.isError && (
        <Card>
          <Body>Could not load your families.</Body>
          <Button label="Retry" variant="secondary" onPress={() => families.refetch()} />
        </Card>
      )}

      {families.data?.map((family) => (
        <View key={family.id} style={{ marginBottom: space(4) }}>
          <Text style={{ color: t.textMuted, fontFamily: font.headingSemibold, fontSize: 13, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: space(2) }}>
            {family.name}
          </Text>
          {family.members.length === 0 && (
            <Card>
              <Body muted>No members yet. Add a parent or child to start tracking their health.</Body>
            </Card>
          )}
          {family.members.map((m) => (
            <Pressable key={m.id} onPress={() => router.push({ pathname: "/member", params: { memberId: m.id } })}>
              <Card>
                <View style={{ flexDirection: "row", alignItems: "center", gap: space(3) }}>
                  <Avatar3D member={m} size={56} />
                  <View style={{ flex: 1 }}>
                    <Body style={{ fontFamily: font.semibold }}>{m.name}</Body>
                    <Text style={{ color: t.textMuted, fontFamily: font.regular, fontSize: 13 }}>
                      {m.relation} · born {m.dob}
                    </Text>
                  </View>
                  <StatusBadge status="green" />
                </View>
              </Card>
            </Pressable>
          ))}
          {family.role === "ADMIN" && (
            <Button
              label="Add member"
              variant="secondary"
              icon="person-add"
              onPress={() => router.push({ pathname: "/add-member", params: { familyId: family.id } })}
            />
          )}
        </View>
      ))}

      {families.data?.length === 0 && (
        <Card>
          <Body>Create your family to get started.</Body>
          <Field label="Family name" value={newFamilyName} onChangeText={setNewFamilyName} placeholder="Sharma family" />
          <ErrorText>{createFamily.isError ? "Could not create family, try again" : ""}</ErrorText>
          <Button
            label="Create family"
            onPress={() => newFamilyName.trim() && createFamily.mutate(newFamilyName.trim())}
            loading={createFamily.isPending}
          />
        </Card>
      )}
    </Screen>
  );
}
