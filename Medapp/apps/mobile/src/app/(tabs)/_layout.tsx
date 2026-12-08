import { Redirect } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { View, Text, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "expo-router/build/react-navigation/bottom-tabs";
import { useSession } from "../../stores/session";
import { useTheme } from "../../theme/useTheme";
import { Icon, type IconName } from "../../components/Icon";
import { usePushToken } from "../../hooks/usePushToken";

const TABS: Record<string, { label: string; icon: IconName }> = {
  today: { label: "Today", icon: "today" },
  family: { label: "Family", icon: "family" },
  reports: { label: "Reports", icon: "reports" },
  settings: { label: "Settings", icon: "settings" },
};

/** Ink tab bar; the active tab carries the calendar's red tick above it. */
function CalendarTabBar({ state, navigation }: BottomTabBarProps) {
  const { t, font } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      role="navigation"
      accessibilityLabel="Main"
      style={{ flexDirection: "row", borderTopWidth: 1, borderColor: t.rule, backgroundColor: t.paper, paddingBottom: Math.max(insets.bottom, 8), paddingTop: 8 }}
    >
      {state.routes.map((route, index) => {
        const tab = TABS[route.name];
        if (!tab) return null;
        const focused = state.index === index;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="link"
            aria-current={focused ? "page" : undefined}
            accessibilityLabel={tab.label}
            onPress={() => {
              const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
            }}
            style={{ flex: 1, alignItems: "center", gap: 3, minHeight: 48, justifyContent: "center" }}
          >
            <View style={{ width: 60, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: focused ? t.blueTint : "transparent" }}>
              <Icon name={tab.icon} color={focused ? t.blue : t.inkMuted} strokeWidth={focused ? 2.1 : 1.6} />
            </View>
            <Text style={{ fontFamily: focused ? font.bold : font.medium, fontSize: 11.5, color: focused ? t.blue : t.inkMuted }}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const { user, hydrated } = useSession();
  usePushToken(!!user);
  if (hydrated && !user) return <Redirect href="/login" />;
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <CalendarTabBar {...props} />}>
      <Tabs.Screen name="today" />
      <Tabs.Screen name="family" />
      <Tabs.Screen name="reports" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
