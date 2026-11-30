import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../api/client";
import { Screen, Title, Body, Button, ErrorText, Card } from "../ui";

export default function UploadReport() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const qc = useQueryClient();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const pickAndUpload = async (source: "camera" | "library") => {
    setError("");
    const permission =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError("Permission needed to access your " + (source === "camera" ? "camera" : "photos"));
      return;
    }

    const result = await (source === "camera"
      ? ImagePicker.launchCameraAsync({ base64: true, quality: 0.6 })
      : ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.6 }));
    if (result.canceled || !result.assets[0].base64) return;

    setLoading(true);
    try {
      await api.post(`/members/${memberId}/reports`, {
        fileBase64: result.assets[0].base64,
        fileType: "image",
      });
      qc.invalidateQueries({ queryKey: ["reports", memberId] });
      router.back();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not reach the server");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Title>Upload a lab report</Title>
      <Card>
        <Body muted>
          Take a photo or choose one from your gallery. Our AI will read the results and summarize them in plain
          English — this is not a diagnosis, always discuss results with your doctor.
        </Body>
      </Card>
      <ErrorText>{error}</ErrorText>
      <Button label="Take a photo" icon="camera" onPress={() => pickAndUpload("camera")} loading={loading} />
      <Button
        label="Choose from gallery"
        variant="secondary"
        icon="images"
        onPress={() => pickAndUpload("library")}
        loading={loading}
      />
      <Button label="Cancel" variant="secondary" onPress={() => router.back()} />
    </Screen>
  );
}
