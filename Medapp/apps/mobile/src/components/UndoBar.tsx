import { useEffect } from "react";
import { AccessibilityInfo, Platform, Pressable, Text, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown, useAnimatedStyle, useSharedValue, withTiming, Easing } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSegments } from "expo-router";
import { useUndo } from "../stores/undo";
import { useDoseAction } from "../api/hooks";
import { useTheme } from "../theme/useTheme";
import { space, radius, memberTouch } from "../theme/tokens";
import { Icon } from "./Icon";

const SHOW_MS = 5000;
const SHOW_MS_SCREEN_READER = 10000; // time to hear the message and find the button
const TAB_BAR = 60; // CalendarTabBar without its bottom padding

/**
 * "Metformin marked as taken · Undo", for a few seconds after a dose is marked.
 * A mis-tap is easy on a phone, and older hands make more of them.
 */
export function UndoBar() {
  const item = useUndo((s) => s.item);
  const clear = useUndo((s) => s.clear);
  const act = useDoseAction();
  const { t, font, fontScale, isMember } = useTheme();
  const insets = useSafeAreaInsets();
  const segments = useSegments();
  const progress = useSharedValue(1);

  useEffect(() => {
    if (!item) return;
    let timer: ReturnType<typeof setTimeout>;
    let cancelled = false;
    // react-native-web can't tell and always answers true, so the web keeps the plain 5 seconds.
    (Platform.OS === "web" ? Promise.resolve(false) : AccessibilityInfo.isScreenReaderEnabled())
      .catch(() => false)
      .then((reader) => {
        if (cancelled) return;
        const duration = reader ? SHOW_MS_SCREEN_READER : SHOW_MS;
        AccessibilityInfo.announceForAccessibility(`${item.text}. Undo button available.`);
        progress.value = 1;
        progress.value = withTiming(0, { duration, easing: Easing.linear });
        timer = setTimeout(() => clear(item.doseId), duration);
      });
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [item, clear, progress]);

  const bar = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  if (!item) return null;

  const onTabs = segments[0] === "(tabs)";
  const size = (isMember ? 19 : 15) * Math.min(fontScale, 1.25);
  const undo = () => {
    clear(item.doseId);
    act.mutate({ id: item.doseId, action: "undo" });
  };

  return (
    <Animated.View
      key={item.key}
      entering={FadeInDown.duration(180)}
      exiting={FadeOutDown.duration(140)}
      pointerEvents="box-none"
      style={{ position: "absolute", left: space(4), right: space(4), bottom: onTabs ? Math.max(insets.bottom, 8) + TAB_BAR + space(2) : insets.bottom + space(3), alignItems: "center" }}
    >
      <View
        accessibilityLiveRegion="polite"
        style={{
          width: "100%",
          maxWidth: 560,
          minHeight: isMember ? memberTouch + 8 : 56,
          borderRadius: radius.card,
          backgroundColor: t.ink,
          overflow: "hidden",
          shadowColor: "#000",
          shadowOpacity: 0.18,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 6,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: space(3), paddingLeft: space(4), paddingRight: space(2), paddingVertical: space(2), flex: 1 }}>
          <Icon name="check" size={isMember ? 24 : 20} color={t.paper} strokeWidth={2.2} />
          <Text style={{ flex: 1, color: t.paper, fontFamily: font.medium, fontSize: size }} numberOfLines={2}>
            {item.text}
          </Text>
          <Pressable
            onPress={undo}
            accessibilityRole="button"
            accessibilityLabel={`Undo. ${item.text}`}
            hitSlop={8}
            style={({ pressed }) => ({
              minHeight: isMember ? memberTouch : 44,
              paddingHorizontal: space(4),
              borderRadius: radius.pill,
              backgroundColor: t.paper,
              flexDirection: "row",
              alignItems: "center",
              gap: space(1),
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Icon name="undo" size={isMember ? 22 : 18} color={t.ink} strokeWidth={2} />
            <Text style={{ color: t.ink, fontFamily: font.bold, fontSize: size }}>Undo</Text>
          </Pressable>
        </View>
        <Animated.View accessibilityElementsHidden importantForAccessibility="no" style={[{ height: 3, backgroundColor: t.paper, opacity: 0.55 }, bar]} />
      </View>
    </Animated.View>
  );
}
