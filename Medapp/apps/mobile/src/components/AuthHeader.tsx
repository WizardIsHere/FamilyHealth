import { View, Text } from "react-native";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { todayDay, dayParts, WEEKDAYS, MONTHS } from "../lib/dates";
import { T } from "../ui";

/** The masthead of the family calendar: wordmark, today's date, then the page's purpose. */
export function AuthHeader({ title, text }: { title: string; text?: string }) {
  const { t, font } = useTheme();
  const { d, m, y, dow } = dayParts(todayDay());
  return (
    <View style={{ paddingTop: space(6) }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", borderBottomWidth: 2, borderColor: t.ink, paddingBottom: space(2) }} accessibilityRole="header" accessibilityLabel="FamilyHealth">
        <Text style={{ fontFamily: font.cBlack, fontSize: 30, letterSpacing: 1, color: t.ink }}>FAMILY</Text>
        <Text style={{ fontFamily: font.cBlack, fontSize: 30, letterSpacing: 1, color: t.red }}>HEALTH</Text>
      </View>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space(3), paddingVertical: space(4), borderBottomWidth: 1, borderColor: t.rule }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={{ fontFamily: font.cBlack, fontSize: 88, lineHeight: 78, color: dow === 0 ? t.red : t.ink, letterSpacing: -2 }}>{d}</Text>
        <View style={{ paddingBottom: 4 }}>
          <Text style={{ fontFamily: font.cSemibold, fontSize: 15, letterSpacing: 2.4, color: dow === 0 ? t.red : t.ink, textTransform: "uppercase" }}>{WEEKDAYS[dow]}</Text>
          <Text style={{ fontFamily: font.cSemibold, fontSize: 15, letterSpacing: 2.4, color: t.red, textTransform: "uppercase" }}>{`${MONTHS[m]} ${y}`}</Text>
        </View>
      </View>
      <T v="title" style={{ marginTop: space(6) }}>{title}</T>
      {text ? <T muted style={{ marginTop: space(2) }}>{text}</T> : null}
    </View>
  );
}
