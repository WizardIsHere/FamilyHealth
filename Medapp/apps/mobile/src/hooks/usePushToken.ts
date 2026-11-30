import { useEffect } from "react";
import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { api } from "../api/client";

// Registers this device for missed-dose push alerts. Best-effort: silently no-ops
// on web, simulators, or when push isn't available (e.g. Expo Go without a dev build).
export function usePushToken(enabled: boolean) {
  useEffect(() => {
    if (!enabled || Platform.OS === "web" || !Device.isDevice) return;
    (async () => {
      try {
        const existing = await Notifications.getPermissionsAsync();
        let status = existing.status;
        if (status !== "granted") {
          status = (await Notifications.requestPermissionsAsync()).status;
        }
        if (status !== "granted") return;

        const { data: expoToken } = await Notifications.getExpoPushTokenAsync();
        await api.post("/push-tokens", { expoToken });
      } catch {
        // no EAS project configured, or push unsupported in this runtime — skip quietly
      }
    })();
  }, [enabled]);
}
