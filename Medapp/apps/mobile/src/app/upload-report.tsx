import { useState } from "react";
import { View, Pressable, ActivityIndicator } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useQueryClient } from "@tanstack/react-query";
import type { LabReportDto } from "@familyhealth/shared";
import { api, ApiError } from "../api/client";
import { useMember } from "../api/hooks";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { Icon, type IconName } from "../components/Icon";
import { Screen, TopBar, T, InlineError, Notice } from "../ui";
import { DEMO } from "../config";

export default function UploadReport() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const { t } = useTheme();
  const qc = useQueryClient();
  const { member } = useMember(memberId);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"camera" | "library" | null>(null);
  const first = member?.name.split(" ")[0];

  const pick = async (source: "camera" | "library") => {
    setError("");
    const permission =
      source === "camera" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setError(`FamilyHealth needs access to your ${source === "camera" ? "camera" : "photos"}. Allow it in your phone's settings.`);
      return;
    }
    const result = await (source === "camera"
      ? ImagePicker.launchCameraAsync({ base64: true, quality: 0.6 })
      : ImagePicker.launchImageLibraryAsync({ base64: true, quality: 0.6, mediaTypes: ["images"] }));
    if (result.canceled || !result.assets[0]?.base64) return;

    setBusy(source);
    try {
      const report = await api.post<LabReportDto>(`/members/${memberId}/reports`, { fileBase64: result.assets[0].base64, fileType: "image" });
      qc.invalidateQueries({ queryKey: ["reports", memberId] });
      router.replace({ pathname: "/report", params: { reportId: report.id } });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not upload. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  };

  const option = (source: "camera" | "library", icon: IconName, title: string, detail: string) => (
    <Pressable
      onPress={() => pick(source)}
      disabled={!!busy}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space(4), minHeight: 88, borderBottomWidth: 1, borderColor: t.rule, opacity: pressed || (busy && busy !== source) ? 0.5 : 1 })}
    >
      <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: t.blueTint, alignItems: "center", justifyContent: "center" }}>
        {busy === source ? <ActivityIndicator color={t.blue} /> : <Icon name={icon} size={26} color={t.blue} />}
      </View>
      <View style={{ flex: 1 }}>
        <T v="strong">{busy === source ? "Uploading" : title}</T>
        <T v="small" muted>{detail}</T>
      </View>
      <Icon name="chevronRight" size={18} color={t.inkMuted} />
    </Pressable>
  );

  return (
    <Screen>
      <TopBar title={first ? `Report for ${first}` : "Upload a report"} onBack={() => router.back()} />
      <T v="title" style={{ marginTop: space(2) }}>Add a lab report</T>
      <T muted style={{ marginTop: space(2) }}>
        FamilyHealth reads each value, marks anything outside the normal range and explains the report in plain words. It takes about a minute.
      </T>
      {DEMO ? (
        <Notice
          tone="attention"
          art="test_tube"
          title="Uploading is off in this demo"
          text="So nobody's real medical photos end up on a public server. Open Amma's reports to see one that has already been read."
        />
      ) : (
        <View style={{ marginTop: space(6), borderTopWidth: 2, borderColor: t.ink }}>
          {option("camera", "camera", "Take a photo", "Lay the page flat in good light, the whole page in view")}
          {option("library", "image", "Choose from photos", "A photo or screenshot you already have")}
        </View>
      )}
      <InlineError text={error} />
      <Notice text="The summary is there to help you understand the report. It is not a diagnosis. Discuss results with a doctor." />
    </Screen>
  );
}
