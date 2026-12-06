import { useState, type ReactNode } from "react";
import { View, Text, Pressable } from "react-native";
import type { AdherenceDayDto } from "@familyhealth/shared";
import { useAdherence } from "../api/hooks";
import { useTheme } from "../theme/useTheme";
import { space, minTouch } from "../theme/tokens";
import { MONTHS, WEEKDAYS, WEEKDAYS_SHORT, addMonths, dayParts, monthGrid, todayDay } from "../lib/dates";
import { dayMark, monthSummary, type DayMark } from "../lib/adherence";
import { Icon } from "./Icon";
import { T, PenRing, SectionHead, SkeletonRows } from "../ui";

function describe(mark: DayMark, day: AdherenceDayDto | undefined): string {
  if (!day || mark === "none") return "no doses";
  if (mark === "full") return `all ${day.total} ${day.total === 1 ? "dose" : "doses"} taken`;
  if (mark === "missed") return `${day.missed} missed, ${day.taken} of ${day.total} taken`;
  if (mark === "today") return `today, ${day.taken} of ${day.total} taken so far`;
  return `${day.taken} of ${day.total} taken${day.skipped ? `, ${day.skipped} skipped` : ""}`;
}

/**
 * The month page of one person's doses: a tick for a day with every dose taken, a red
 * pen ring round a day with a miss, a saffron dot for a day skipped or only partly done.
 * Tapping a day shows its doses in the list above.
 */
export function AdherenceMonth({ memberId, selected, onSelect }: { memberId: string; selected: string; onSelect: (day: string) => void }) {
  const { t, font } = useTheme();
  const [month, setMonth] = useState(todayDay().slice(0, 7));
  const q = useAdherence(memberId, month);
  const today = q.data?.today ?? todayDay();
  const byDate = new Map((q.data?.days ?? []).map((d) => [d.date, d]));
  const [y, m] = month.split("-").map(Number);
  const cells = monthGrid(y, m - 1);
  const summary = monthSummary(q.data?.days ?? [], today);
  const isCurrent = month >= today.slice(0, 7);
  const step = (n: number) => setMonth(addMonths(`${month}-01`, n).slice(0, 7));

  const line = summary.days
    ? `Every dose taken on ${summary.fullDays} of ${summary.days} ${summary.days === 1 ? "day" : "days"}${summary.percent !== null ? `, ${summary.percent}% of doses` : ""}`
    : isCurrent
      ? "The month fills in as each day ends."
      : "No doses recorded this month.";

  return (
    <View>
      <SectionHead title={isCurrent ? "This month" : `${MONTHS[m - 1]} ${y}`} meta={summary.missedDays ? `${summary.missedDays} with a miss` : undefined} />
      <View style={{ flexDirection: "row", alignItems: "center", marginTop: space(1) }}>
        <Pressable onPress={() => step(-1)} accessibilityRole="button" accessibilityLabel="Previous month" style={{ width: minTouch, height: minTouch, alignItems: "center", justifyContent: "center" }}>
          <Icon name="chevronLeft" color={t.ink} />
        </Pressable>
        <Text style={{ flex: 1, textAlign: "center", fontFamily: font.cBold, fontSize: 20, letterSpacing: 2, textTransform: "uppercase", color: t.red }}>
          {`${MONTHS[m - 1]} ${y}`}
        </Text>
        <Pressable
          onPress={() => step(1)}
          disabled={isCurrent}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          accessibilityState={{ disabled: isCurrent }}
          style={{ width: minTouch, height: minTouch, alignItems: "center", justifyContent: "center", opacity: isCurrent ? 0.25 : 1 }}
        >
          <Icon name="chevronRight" color={t.ink} />
        </Pressable>
      </View>
      <T v="small" muted style={{ marginBottom: space(2) }}>{line}</T>

      <View style={{ flexDirection: "row", borderBottomWidth: 1, borderColor: t.ink, paddingBottom: space(1.5) }}>
        {WEEKDAYS_SHORT.map((w, i) => (
          <Text key={w} style={{ flex: 1, textAlign: "center", fontFamily: font.cSemibold, fontSize: 12, letterSpacing: 1.3, textTransform: "uppercase", color: i === 0 ? t.red : t.inkMuted }}>
            {w}
          </Text>
        ))}
      </View>
      {q.isPending ? (
        <SkeletonRows rows={2} />
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {cells.map((date, i) => {
            if (!date) return <View key={`x${i}`} style={{ width: `${100 / 7}%`, height: 56, borderBottomWidth: 1, borderColor: t.rule }} />;
            const { d, dow } = dayParts(date);
            const day = byDate.get(date);
            const mark = dayMark(day, date === today);
            const future = date > today;
            const on = date === selected;
            const fg = on ? t.paper : future ? t.rule : mark === "none" ? t.inkMuted : dow === 0 ? t.red : t.ink;
            const num = (
              <Text style={{ fontFamily: font.cBold, fontSize: 19, lineHeight: 22, color: fg, fontVariant: ["tabular-nums"], textDecorationLine: date === today && !on ? "underline" : "none" }}>
                {d}
              </Text>
            );
            return (
              <Pressable
                key={date}
                disabled={future}
                onPress={() => onSelect(date)}
                accessibilityRole="button"
                accessibilityState={{ selected: on, disabled: future }}
                accessibilityLabel={`${WEEKDAYS[dow]} ${d} ${MONTHS[m - 1]}: ${future ? "not yet" : describe(mark, day)}`}
                style={({ pressed }) => ({
                  width: `${100 / 7}%`,
                  height: 56,
                  alignItems: "center",
                  justifyContent: "center",
                  borderBottomWidth: 1,
                  borderLeftWidth: dow === 0 ? 0 : 1,
                  borderColor: t.rule,
                  backgroundColor: on ? t.ink : pressed ? t.paperSunk : mark === "full" ? t.greenTint : "transparent",
                })}
              >
                {mark === "missed" ? <PenRing color={on ? t.paper : t.red}>{num}</PenRing> : num}
                <View style={{ height: 12, alignItems: "center", justifyContent: "center" }}>
                  {mark === "full" ? <Icon name="check" size={12} color={on ? t.paper : t.green} strokeWidth={2.8} /> : null}
                  {mark === "partial" ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: t.saffron }} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space(4), marginTop: space(3) }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Legend swatch={<Icon name="check" size={13} color={t.green} strokeWidth={2.8} />} label="Every dose" />
        <Legend swatch={<View style={{ width: 14, height: 10, borderRadius: 7, borderWidth: 1.5, borderColor: t.red }} />} label="A dose missed" />
        <Legend swatch={<View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: t.saffron }} />} label="Skipped or partly" />
      </View>
    </View>
  );
}

function Legend({ swatch, label }: { swatch: ReactNode; label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 16, alignItems: "center" }}>{swatch}</View>
      <T v="small" muted>{label}</T>
    </View>
  );
}
