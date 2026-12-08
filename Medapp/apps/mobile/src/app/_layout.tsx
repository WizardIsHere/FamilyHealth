import "../lib/boot"; // first: holds the splash until the app is ready
import { useEffect, useRef } from "react";
import { Stack, router, usePathname } from "expo-router";
import { Platform, useColorScheme } from "react-native";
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
import { useLang } from "../stores/lang";
import { DemoStage } from "../components/DemoStage";
import { BootScreen } from "../components/BootScreen";
import { bootDone } from "../lib/boot";
import { OfflineSync } from "../components/OfflineSync";
import { LanguageSync } from "../components/LanguageSync";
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

/**
 * Member Mode ends only by its press and hold. Leaving its screen another way used to
 * keep it on, so the caregiver screens showed in its large type. On the web (the
 * browser's Back button) leaving the screen now ends it; on a phone, the app goes
 * straight back to Member Mode.
 */
// Screens a person in Member Mode can open from it, and come back from.
const MEMBER_MODE_PATHS = ["/member-mode", "/add-reading", "/emergency"];

function MemberModeGuard() {
  const pathname = usePathname();
  const previous = useRef(pathname);
  useEffect(() => {
    const left = MEMBER_MODE_PATHS.includes(previous.current) && !MEMBER_MODE_PATHS.includes(pathname);
    previous.current = pathname;
    const { memberMode, memberModeId, setMemberMode } = useSession.getState();
    if (!left || !memberMode) return;
    if (Platform.OS === "web") setMemberMode(false);
    else router.replace({ pathname: "/member-mode", params: memberModeId ? { memberId: memberModeId } : {} });
  }, [pathname]);
  return null;
}

export default function RootLayout() {
  const hydrate = useSession((s) => s.hydrate);
  useEffect(() => {
    useLang.getState().hydrate();
  }, []);
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  const t = color[scheme];
  const hydrated = useSession((s) => s.hydrated);
  const [fontsLoaded, fontError] = useFonts({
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

  // Ready when the fonts are in (or failed: the system font will do) and the saved sign-in
  // is read. A safety net lifts the splash anyway if something hangs.
  const fontsDone = fontsLoaded || !!fontError;
  useEffect(() => {
    if (fontsDone && hydrated) bootDone();
  }, [fontsDone, hydrated]);
  useEffect(() => {
    const id = setTimeout(bootDone, 10_000);
    return () => clearTimeout(id);
  }, []);

  if (!fontsDone) return <BootScreen />;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style={scheme === "dark" ? "light" : "dark"} />
        <DemoStage>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.paper } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="add-member" options={{ presentation: "modal" }} />
          <Stack.Screen name="medication" options={{ presentation: "modal" }} />
          <Stack.Screen name="add-reading" options={{ presentation: "modal" }} />
          <Stack.Screen name="appointment" options={{ presentation: "modal" }} />
          <Stack.Screen name="medical" options={{ presentation: "modal" }} />
          <Stack.Screen name="upload-report" options={{ presentation: "modal" }} />
          <Stack.Screen name="join" options={{ presentation: "modal" }} />
          <Stack.Screen name="member-mode" options={{ gestureEnabled: false }} />
        </Stack>
        <UndoBar />
        <DoseReminders />
        <OfflineSync />
        <LanguageSync />
        <MemberModeGuard />
        </DemoStage>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
