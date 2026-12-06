import { useEffect, useMemo, useState } from "react";
import { View, Text, Pressable } from "react-native";
import { useTheme } from "../theme/useTheme";
import { space, minTouch, radius } from "../theme/tokens";
import { Icon } from "./Icon";
import { T, Sheet, Chip, ChipRow, Segmented } from "../ui";
import {
  WEEKDAYS,
  WEEKDAYS_SHORT,
  MONTHS,
  MONTHS_SHORT,
  addDays,
  addMonths,
  dayParts,
  diffDays,
  monthGrid,
  relativeDay,
  todayDay,
  hhmm,
} from "../lib/dates";

/** The calendar page head: huge date numeral, day and month, an optional tally. */
export function DateHeader({ day, tally }: { day: string; tally?: { done: number; total: number; label: string } }) {
  const { t, font } = useTheme();
  const { y, m, d, dow } = dayParts(day);
  const rel = relativeDay(day);
  return (
    <View
      accessibilityRole="header"
      accessibilityLabel={`${rel}, ${WEEKDAYS[dow]} ${d} ${MONTHS[m]} ${y}`}
      style={{ flexDirection: "row", alignItems: "flex-end", gap: space(3.5), paddingTop: space(2), paddingBottom: space(3), borderBottomWidth: 2, borderColor: t.ink }}
    >
      <Text
        accessibilityElementsHidden
        style={{ fontFamily: font.cBlack, fontSize: 112, lineHeight: 96, letterSpacing: -3, color: dow === 0 ? t.red : t.ink, includeFontPadding: false, marginBottom: -6 }}
      >
        {d}
      </Text>
      <View style={{ flex: 1, paddingBottom: 2 }}>
        <T v="title" numberOfLines={1}>{titleFor(day)}</T>
        <Text style={{ fontFamily: font.cSemibold, fontSize: 15, letterSpacing: 2.4, textTransform: "uppercase", color: dow === 0 ? t.red : t.ink, marginTop: 6 }}>{WEEKDAYS[dow]}</Text>
        <Text style={{ fontFamily: font.cSemibold, fontSize: 15, letterSpacing: 2.4, textTransform: "uppercase", color: t.red }}>{`${MONTHS[m]} ${y}`}</Text>
      </View>
      {tally && tally.total > 0 ? (
        <View style={{ alignItems: "flex-end", borderLeftWidth: 1, borderColor: t.rule, paddingLeft: space(3.5), paddingBottom: 2 }}>
          <Text style={{ fontFamily: font.cBold, fontSize: 30, color: t.ink, fontVariant: ["tabular-nums"] }}>
            {tally.done}
            <Text style={{ fontFamily: font.cMedium, color: t.inkMuted }}>/{tally.total}</Text>
          </Text>
          <T v="caption" muted>{tally.label}</T>
        </View>
      ) : null}
    </View>
  );
}

// Near days read as words; further days say which way the caregiver is looking.
function titleFor(day: string) {
  const diff = diffDays(day, todayDay());
  if (diff === 0) return "Today";
  if (diff === -1) return "Yesterday";
  if (diff === 1) return "Tomorrow";
  return diff < 0 ? "Looking back" : "Coming up";
}

/**
 * Seven ruled day cells, the selected day inked black, Sundays printed red.
 * Arrows page a week; the calendar button opens the full month page.
 */
export function DateStrip({
  value,
  onChange,
  marks,
}: {
  value: string;
  onChange: (day: string) => void;
  marks?: Record<string, "red" | "amber">;
}) {
  const { t, font, fontScale } = useTheme();
  const today = todayDay();
  const [start, setStart] = useState(() => addDays(value, -2));
  const [sheet, setSheet] = useState(false);

  // Keep the selected day in view when it changes from outside the strip.
  useEffect(() => {
    const offset = diffDays(value, start);
    if (offset < 0 || offset > 6) setStart(addDays(value, -2));
  }, [value, start]);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(start, i)), [start]);
  const arrow = (dir: -1 | 1) => (
    <Pressable
      onPress={() => setStart(addDays(start, dir * 7))}
      accessibilityRole="button"
      accessibilityLabel={dir < 0 ? "Previous week" : "Next week"}
      style={({ pressed }) => ({ width: 28, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.4 : 1 })}
    >
      <Icon name={dir < 0 ? "chevronLeft" : "chevronRight"} size={18} color={t.inkMuted} />
    </Pressable>
  );

  return (
    <View>
      <View accessibilityRole="tablist" style={{ flexDirection: "row", borderBottomWidth: 1, borderColor: t.ink }}>
        {arrow(-1)}
        {days.map((day, i) => {
          const { d, dow } = dayParts(day);
          const on = day === value;
          const sunday = dow === 0;
          const isToday = day === today;
          const mark = marks?.[day];
          const fg = on ? t.paper : sunday ? t.red : t.ink;
          return (
            <Pressable
              key={day}
              onPress={() => onChange(day)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${WEEKDAYS[dow]} ${d}${isToday ? ", today" : ""}${mark === "red" ? ", missed doses" : ""}`}
              style={({ pressed }) => ({
                flex: 1,
                minHeight: 62,
                alignItems: "center",
                justifyContent: "center",
                borderLeftWidth: i === 0 ? 0 : 1,
                borderColor: t.rule,
                backgroundColor: on ? t.ink : pressed ? t.paperSunk : "transparent",
              })}
            >
              <Text style={{ fontFamily: font.cSemibold, fontSize: 11 * Math.min(fontScale, 1.3), letterSpacing: 1.3, textTransform: "uppercase", color: on ? t.paper : sunday ? t.red : t.inkMuted }}>
                {WEEKDAYS_SHORT[dow]}
              </Text>
              <Text style={{ fontFamily: font.cBold, fontSize: 27 * Math.min(fontScale, 1.3), lineHeight: 30 * Math.min(fontScale, 1.3), color: fg, fontVariant: ["tabular-nums"], textDecorationLine: isToday && !on ? "underline" : "none" }}>
                {d}
              </Text>
              <View style={{ height: 6, alignItems: "center", justifyContent: "center" }}>
                {mark ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: mark === "red" ? t.red : t.saffron }} /> : null}
              </View>
            </Pressable>
          );
        })}
        {arrow(1)}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: space(1) }}>
        {value !== today ? (
          <Pressable onPress={() => onChange(today)} accessibilityRole="button" hitSlop={8} style={{ minHeight: minTouch, flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Icon name="back" size={16} color={t.blue} />
            <T v="strong" color={t.blue}>Back to today</T>
          </Pressable>
        ) : (
          <View />
        )}
        <Pressable onPress={() => setSheet(true)} accessibilityRole="button" accessibilityLabel="Pick a date" hitSlop={8} style={{ minHeight: minTouch, flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Icon name="today" size={18} color={t.blue} />
          <T v="strong" color={t.blue}>Pick a date</T>
        </Pressable>
      </View>
      <CalendarSheet
        visible={sheet}
        title="Go to date"
        value={value}
        onClose={() => setSheet(false)}
        onChange={(d) => {
          setSheet(false);
          onChange(d);
        }}
      />
    </View>
  );
}

/**
 * The wall calendar's month page as a date picker. Sundays red, today underlined,
 * the chosen date inked. Tap the month title to jump by year (date of birth).
 */
export function CalendarSheet({
  visible,
  value,
  onChange,
  onClose,
  title,
  min,
  max,
  startInYears,
}: {
  visible: boolean;
  value?: string | null;
  onChange: (day: string) => void;
  onClose: () => void;
  title: string;
  min?: string;
  max?: string;
  /** open on the year grid (useful for birth dates) */
  startInYears?: boolean;
}) {
  const { t, font } = useTheme();
  const today = todayDay();
  const [cursor, setCursor] = useState(value ?? today);
  const [years, setYears] = useState(!!startInYears && !value);
  const [picked, setPicked] = useState<string | null>(value ?? null);

  useEffect(() => {
    if (visible) {
      setCursor(value ?? today);
      setPicked(value ?? null);
      setYears(!!startInYears && !value);
    }
  }, [visible, value, today, startInYears]);

  const { y, m } = dayParts(cursor);
  const cells = monthGrid(y, m);
  const allowed = (day: string) => (!min || day >= min) && (!max || day <= max);
  const yearStart = Math.floor(y / 12) * 12;

  return (
    <Sheet visible={visible} onClose={onClose} title={title} onDone={picked ? () => onChange(picked) : undefined}>
      <View style={{ flexDirection: "row", alignItems: "center", marginTop: space(3) }}>
        <Pressable
          onPress={() => setCursor(years ? addMonths(cursor, -144) : addMonths(cursor, -1))}
          accessibilityRole="button"
          accessibilityLabel={years ? "Earlier years" : "Previous month"}
          style={{ width: minTouch, height: minTouch, alignItems: "center", justifyContent: "center" }}
        >
          <Icon name="chevronLeft" color={t.ink} />
        </Pressable>
        <Pressable onPress={() => setYears(!years)} accessibilityRole="button" accessibilityLabel={years ? "Show month" : "Choose year"} style={{ flex: 1, alignItems: "center", minHeight: minTouch, justifyContent: "center", flexDirection: "row", gap: 6 }}>
          <Text style={{ fontFamily: font.cBold, fontSize: 22, letterSpacing: 2, textTransform: "uppercase", color: t.red }}>
            {years ? `${yearStart} to ${yearStart + 11}` : `${MONTHS[m]} ${y}`}
          </Text>
          <Icon name="chevronDown" size={18} color={t.red} />
        </Pressable>
        <Pressable
          onPress={() => setCursor(years ? addMonths(cursor, 144) : addMonths(cursor, 1))}
          accessibilityRole="button"
          accessibilityLabel={years ? "Later years" : "Next month"}
          style={{ width: minTouch, height: minTouch, alignItems: "center", justifyContent: "center" }}
        >
          <Icon name="chevronRight" color={t.ink} />
        </Pressable>
      </View>

      {years ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: space(3), borderTopWidth: 1, borderColor: t.ink }}>
          {Array.from({ length: 12 }, (_, i) => yearStart + i).map((yr) => {
            const on = yr === y;
            return (
              <Pressable
                key={yr}
                onPress={() => {
                  setCursor(`${yr}-${String(m + 1).padStart(2, "0")}-01`);
                  setYears(false);
                }}
                accessibilityRole="button"
                accessibilityLabel={String(yr)}
                style={({ pressed }) => ({ width: "25%", height: 56, alignItems: "center", justifyContent: "center", borderBottomWidth: 1, borderColor: t.rule, backgroundColor: on ? t.ink : pressed ? t.paperSunk : "transparent" })}
              >
                <Text style={{ fontFamily: font.cBold, fontSize: 22, color: on ? t.paper : t.ink }}>{yr}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <>
          <View style={{ flexDirection: "row", marginTop: space(2), borderBottomWidth: 1, borderColor: t.ink, paddingBottom: space(1.5) }}>
            {WEEKDAYS_SHORT.map((w, i) => (
              <Text key={w} style={{ flex: 1, textAlign: "center", fontFamily: font.cSemibold, fontSize: 12, letterSpacing: 1.3, textTransform: "uppercase", color: i === 0 ? t.red : t.inkMuted }}>
                {w}
              </Text>
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {cells.map((day, i) => {
              if (!day) return <View key={`x${i}`} style={{ width: `${100 / 7}%`, height: 52, borderBottomWidth: 1, borderColor: t.rule }} />;
              const { d, dow } = dayParts(day);
              const on = day === picked;
              const ok = allowed(day);
              return (
                <Pressable
                  key={day}
                  disabled={!ok}
                  onPress={() => setPicked(day)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on, disabled: !ok }}
                  accessibilityLabel={`${WEEKDAYS[dow]} ${d} ${MONTHS[m]}`}
                  style={({ pressed }) => ({ width: `${100 / 7}%`, height: 52, alignItems: "center", justifyContent: "center", borderBottomWidth: 1, borderLeftWidth: dow === 0 ? 0 : 1, borderColor: t.rule, backgroundColor: on ? t.ink : pressed ? t.paperSunk : "transparent" })}
                >
                  <Text
                    style={{
                      fontFamily: font.cBold,
                      fontSize: 22,
                      color: on ? t.paper : !ok ? t.rule : dow === 0 ? t.red : t.ink,
                      textDecorationLine: day === today && !on ? "underline" : "none",
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {d}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={{ flexDirection: "row", gap: space(2), marginTop: space(3) }}>
            {allowed(today) && (
              <Chip label="Today" selected={picked === today} onPress={() => { setPicked(today); setCursor(today); }} />
            )}
            {allowed(addDays(today, -1)) && (
              <Chip label="Yesterday" selected={picked === addDays(today, -1)} onPress={() => { const d = addDays(today, -1); setPicked(d); setCursor(d); }} />
            )}
          </View>
        </>
      )}
      <T v="small" muted style={{ marginTop: space(3) }}>
        {picked ? `Selected: ${dayParts(picked).d} ${MONTHS_SHORT[dayParts(picked).m]} ${dayParts(picked).y}` : "Tap a date, then Done."}
      </T>
    </Sheet>
  );
}

/** Tap-only time picker: hour grid, minute chips, AM/PM. Value is 24h "HH:MM". */
export function TimeSheet({ visible, value, onChange, onClose, title = "Time" }: { visible: boolean; value: string; onChange: (hhmm: string) => void; onClose: () => void; title?: string }) {
  const { t, font } = useTheme();
  const [h24, setH24] = useState(8);
  const [min, setMin] = useState(0);
  useEffect(() => {
    if (visible) {
      const [h, m] = value.split(":").map(Number);
      setH24(h);
      setMin(m);
    }
  }, [visible, value]);
  const pm = h24 >= 12;
  const h12 = h24 % 12 || 12;
  const setHour12 = (h: number) => setH24((h % 12) + (pm ? 12 : 0));
  return (
    <Sheet visible={visible} onClose={onClose} title={title} onDone={() => onChange(hhmm(h24, min))}>
      <View style={{ alignItems: "center", marginTop: space(4) }}>
        <Text style={{ fontFamily: font.cBold, fontSize: 56, color: t.ink, fontVariant: ["tabular-nums"] }}>
          {h12}:{String(min).padStart(2, "0")}
          <Text style={{ fontSize: 24, color: t.inkMuted }}> {pm ? "PM" : "AM"}</Text>
        </Text>
      </View>
      <Segmented options={[{ key: "AM", label: "AM" }, { key: "PM", label: "PM" }]} value={pm ? "PM" : "AM"} onChange={(k) => setH24((h24 % 12) + (k === "PM" ? 12 : 0))} />
      <T v="caption" muted style={{ marginTop: space(5) }}>Hour</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", borderTopWidth: 1, borderColor: t.ink, marginTop: space(2) }}>
        {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => {
          const on = h === h12;
          return (
            <Pressable key={h} onPress={() => setHour12(h)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${h} o'clock`} style={({ pressed }) => ({ width: "16.66%", height: 52, alignItems: "center", justifyContent: "center", borderBottomWidth: 1, borderColor: t.rule, backgroundColor: on ? t.ink : pressed ? t.paperSunk : "transparent" })}>
              <Text style={{ fontFamily: font.cBold, fontSize: 22, color: on ? t.paper : t.ink }}>{h}</Text>
            </Pressable>
          );
        })}
      </View>
      <T v="caption" muted style={{ marginTop: space(5) }}>Minutes</T>
      <ChipRow>
        {[0, 15, 30, 45].map((mm) => (
          <Chip key={mm} label={`:${String(mm).padStart(2, "0")}`} selected={mm === min} onPress={() => setMin(mm)} />
        ))}
      </ChipRow>
    </Sheet>
  );
}

/** Days of week as chips, with an "Every day" shortcut. Empty array means every day. */
export function WeekdayPicker({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  const { t, font } = useTheme();
  const every = value.length === 0 || value.length === 7;
  return (
    <View>
      <ChipRow>
        <Chip label="Every day" selected={every} onPress={() => onChange([])} />
      </ChipRow>
      <View style={{ flexDirection: "row", gap: 6, marginTop: space(2) }}>
        {WEEKDAYS_SHORT.map((w, i) => {
          const on = !every && value.includes(i);
          return (
            <Pressable
              key={w}
              onPress={() => {
                const base = every ? [] : value;
                const next = base.includes(i) ? base.filter((x) => x !== i) : [...base, i].sort();
                onChange(next.length === 7 ? [] : next);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={WEEKDAYS[i]}
              style={{ flex: 1, height: 48, borderRadius: radius.input, borderWidth: 1.5, borderColor: on ? t.ink : t.rule, backgroundColor: on ? t.ink : "transparent", alignItems: "center", justifyContent: "center" }}
            >
              <Text style={{ fontFamily: font.cBold, fontSize: 15, letterSpacing: 1, color: on ? t.paper : i === 0 ? t.red : t.ink }}>{w.charAt(0)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
