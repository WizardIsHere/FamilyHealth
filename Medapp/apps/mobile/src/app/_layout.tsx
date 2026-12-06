import { useEffect } from "react";
import { Stack } from "expo-router";
import { View, ActivityIndicator, Platform, useColorScheme } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { useFonts } from "expo-font";
import { Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, Barlow_700Bold } from "@expo-google-fonts/barlow";
import {
  BarlowCondensed_500Medium,
  BarlowCondensed_600SemiBold,
  BarlowCondensed_700Bold,
  BarlowCondensed_800ExtraBold,
} from "@expo-google-fonts/barlow-condensed";
import { useSession } from "../stores/session";
import { color } from "../theme/tokens";
import { DoseReminders } from "../hooks/useDoseReminders";
import { UndoBar } from "../components/UndoBar";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } });

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export default function RootLayout() {
  const hydrate = useSession((s) => s.hydrate);
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  const t = color[scheme];
  const [fontsLoaded] = useFonts({
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    Barlow_700Bold,
    BarlowCondensed_500Medium,
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
    BarlowCondensed_800ExtraBold,
  });

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: t.paper }}>
        <ActivityIndicator color={t.blue} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style={scheme === "dark" ? "light" : "dark"} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.paper } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="add-member" options={{ presentation: "modal" }} />
          <Stack.Screen name="medication" options={{ presentation: "modal" }} />
          <Stack.Screen name="upload-report" options={{ presentation: "modal" }} />
          <Stack.Screen name="join" options={{ presentation: "modal" }} />
          <Stack.Screen name="member-mode" options={{ gestureEnabled: false }} />
        </Stack>
        <UndoBar />
        <DoseReminders />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
