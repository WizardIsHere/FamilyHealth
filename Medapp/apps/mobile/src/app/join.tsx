import { useState } from "react";
import { router } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../api/client";
import { space } from "../theme/tokens";
import { Screen, TopBar, T, Field, Button } from "../ui";

export default function Join() {
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const clean = code.replace(/[^0-9a-z]/gi, "").toUpperCase();

  const join = useMutation({
    mutationFn: () => api.post<{ familyId: string; role: string }>(`/invites/${clean}/accept`),
    onSuccess: () => {
      qc.invalidateQueries();
      router.replace("/family");
    },
  });

  return (
    <Screen footer={<Button label="Join family" icon="check" disabled={clean.length < 8} loading={join.isPending} onPress={() => join.mutate()} />}>
      <TopBar title="Join a family" onBack={() => router.back()} />
      <T v="title" style={{ marginTop: space(2) }}>Enter your invite code</T>
      <T muted style={{ marginTop: space(2) }}>
        The person who manages the family can create one from the Family tab. Codes work once and last 7 days.
      </T>
      <Field
        label="Invite code"
        value={code}
        onChangeText={setCode}
        placeholder="A1B2 C3D4 E5F6 G7H8 J9K0"
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        returnKeyType="go"
        onSubmitEditing={() => clean.length >= 8 && join.mutate()}
        error={join.error ? (join.error instanceof ApiError ? join.error.message : "Could not reach the server. Try again.") : undefined}
      />
    </Screen>
  );
}
