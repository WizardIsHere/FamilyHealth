import { useEffect, useState } from "react";
import { ActivityIndicator, View, useColorScheme } from "react-native";
import { color } from "../theme/tokens";

/**
 * What sits under the splash (phones) or the HTML loading screen (web) while the app gets
 * ready: plain paper, so nothing changes when they lift. A spinner appears only if this is
 * somehow still showing after a few seconds.
 */
export function BootScreen() {
  const t = color[useColorScheme() === "dark" ? "dark" : "light"];
  const [late, setLate] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setLate(true), 3000);
    return () => clearTimeout(id);
  }, []);
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: t.paper }}>
      {late ? <ActivityIndicator color={t.blue} accessibilityLabel="Loading" /> : null}
    </View>
  );
}
