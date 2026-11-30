import { useState } from "react";
import { Platform, Share } from "react-native";
import { router } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import { api, ApiError } from "../api/client";
import { useSession } from "../stores/session";
import { Screen, Title, Body, Button, Card, ErrorText } from "../ui";

export default function Settings() {
  const { signOut } = useSession();
  const [error, setError] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const exportData = useMutation({
    mutationFn: () => api.get<object>("/me/export"),
    onSuccess: (data) => {
      const json = JSON.stringify(data, null, 2);
      if (Platform.OS === "web") {
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "familyhealth-export.json";
        a.click();
        URL.revokeObjectURL(url);
      } else {
        Share.share({ message: json, title: "FamilyHealth data export" });
      }
    },
    onError: () => setError("Could not export your data, try again"),
  });

  const deleteAccount = useMutation({
    mutationFn: () => api.del("/me"),
    onSuccess: async () => {
      await signOut();
      router.replace("/login");
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : "Could not delete your account"),
  });

  return (
    <Screen>
      <Title>Settings</Title>

      <Card>
        <Body>Export your data</Body>
        <Body muted>Download everything stored for the families you belong to, as a JSON file.</Body>
        <Button label="Export my data" icon="download" onPress={() => exportData.mutate()} loading={exportData.isPending} />
      </Card>

      <Card>
        <Body>Delete account</Body>
        <Body muted>
          Removes your login and personal access. Family and member records stay if other caregivers still belong
          to the family.
        </Body>
        <ErrorText>{error}</ErrorText>
        <Button
          label={confirmingDelete ? "Tap again to confirm delete" : "Delete my account"}
          variant="secondary"
          icon="trash"
          onPress={() => (confirmingDelete ? deleteAccount.mutate() : setConfirmingDelete(true))}
          loading={deleteAccount.isPending}
        />
        {confirmingDelete && (
          <Button label="Cancel" variant="secondary" onPress={() => setConfirmingDelete(false)} />
        )}
      </Card>
    </Screen>
  );
}
