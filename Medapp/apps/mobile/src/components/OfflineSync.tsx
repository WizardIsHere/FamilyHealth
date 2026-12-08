import { useEffect } from "react";
import { AppState, Platform, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { useOffline } from "../stores/offline";
import { useSession } from "../stores/session";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { refreshDoses } from "../api/hooks";
import { Icon } from "./Icon";
import { T } from "../ui";

/**
 * Sends dose taps made with no signal, whenever the app opens, comes forward, the browser
 * reports it's online, or every 30 seconds while any are waiting. A quiet bar says so.
 */
export function OfflineSync() {
  const { t } = useTheme();
  const qc = useQueryClient();
  const user = useSession((s) => s.user);
  const count = useOffline((s) => s.items.length);

  useEffect(() => {
    useOffline.getState().hydrate();
  }, []);

  useEffect(() => {
    if (!user) return;
    const run = () => {
      useOffline.getState().flush().then((n) => (n > 0 ? refreshDoses(qc) : undefined)).catch(() => {});
    };
    run();
    const sub = AppState.addEventListener("change", (s) => s === "active" && run());
    const timer = setInterval(run, 30_000);
    if (Platform.OS === "web") window.addEventListener("online", run);
    return () => {
      sub.remove();
      clearInterval(timer);
      if (Platform.OS === "web") window.removeEventListener("online", run);
    };
  }, [user, qc]);

  if (!count) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space(2), paddingVertical: space(2), paddingHorizontal: space(4), backgroundColor: t.saffronTint }}
    >
      <Icon name="clock" size={16} color={t.ink} />
      <T v="small">{count === 1 ? "1 change saved on this phone, sending when you're back online" : `${count} changes saved on this phone, sending when you're back online`}</T>
    </View>
  );
}
