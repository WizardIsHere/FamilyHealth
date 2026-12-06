import { useState } from "react";
import { View, Text, type LayoutChangeEvent, type GestureResponderEvent } from "react-native";
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import type { ReadingDto, ReadingKind } from "@familyhealth/shared";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { clock, dayParts, MONTHS_SHORT, shortDate, toDay } from "../lib/dates";
import { CONTEXT_WORD, KIND_NAME, readingValue } from "../lib/readings";
import { T } from "../ui";

const H = 176;
const PAD = { top: 16, bottom: 24, left: 6, right: 34 };
const HOUR = 3600 * 1000;

const axisDate = (iso: string) => {
  const { d, m } = dayParts(toDay(new Date(iso)));
  return `${d} ${MONTHS_SHORT[m]}`.toUpperCase();
};
const when = (iso: string) => {
  const c = clock(iso);
  return `${shortDate(toDay(new Date(iso)))}, ${c.time} ${c.meridiem}`;
};

/**
 * Readings over time, on the calendar's ruled paper. Blood pressure is two lines, the
 * top number always above the bottom one; sugar is fasting (filled dots) and after a
 * meal (hollow dots). The usual limits are labelled hairlines, and the zone past them
 * is washed. Tap anywhere on it to read the nearest reading; the list below the chart
 * has every value too.
 */
export function ReadingChart({ readings, kind }: { readings: ReadingDto[]; kind: ReadingKind }) {
  const { t, font } = useTheme();
  const [w, setW] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const pts = [...readings].sort((a, b) => a.takenAt.localeCompare(b.takenAt));
  if (pts.length === 0) return null;

  const times = pts.map((r) => new Date(r.takenAt).getTime());
  const t0 = times[0] - 12 * HOUR;
  const t1 = Math.max(times[times.length - 1] + 12 * HOUR, Date.now());
  const values = pts.flatMap((r) => (kind === "BP" ? [r.systolic ?? 0, r.diastolic ?? 0] : [r.sugar ?? 0]));
  const lo = Math.min(kind === "BP" ? 76 : 60, ...values) - 6;
  const hi = Math.max(kind === "BP" ? 150 : 200, ...values) + 8;
  const innerW = Math.max(1, w - PAD.left - PAD.right);
  const innerH = H - PAD.top - PAD.bottom;
  const x = (ms: number) => PAD.left + ((ms - t0) / (t1 - t0)) * innerW;
  const y = (v: number) => PAD.top + (1 - (v - lo) / (hi - lo)) * innerH;
  const path = (rs: ReadingDto[], v: (r: ReadingDto) => number) =>
    rs.map((r, i) => `${i ? "L" : "M"}${x(new Date(r.takenAt).getTime()).toFixed(1)} ${y(v(r)).toFixed(1)}`).join(" ");

  const limits = kind === "BP" ? [140, 90] : [180, 130, 70];
  const showDots = kind === "SUGAR" || pts.length <= 16;
  const last = pts[pts.length - 1];
  const sel = pts.find((r) => r.id === picked) ?? null;

  const fasting = pts.filter((r) => r.context === "FASTING");
  const afterMeal = pts.filter((r) => r.context === "AFTER_MEAL");
  const other = pts.filter((r) => r.context === "RANDOM");

  const pick = (e: GestureResponderEvent) => {
    const px = e.nativeEvent.locationX;
    let best = pts[0];
    for (const r of pts) if (Math.abs(x(new Date(r.takenAt).getTime()) - px) < Math.abs(x(new Date(best.takenAt).getTime()) - px)) best = r;
    setPicked(best.id);
  };

  const dot = (r: ReadingDto, v: number, color: string, hollow = false, big = false) => (
    <Circle
      key={`${r.id}-${v}`}
      cx={x(new Date(r.takenAt).getTime())}
      cy={y(v)}
      r={big ? 5.5 : 4}
      fill={hollow ? t.paper : color}
      stroke={hollow ? color : t.paper}
      strokeWidth={2}
    />
  );
  const ring = (r: ReadingDto, v: number, color: string) => (
    <Circle key={`ring-${v}`} cx={x(new Date(r.takenAt).getTime())} cy={y(v)} r={8} fill="none" stroke={color} strokeWidth={2} />
  );

  const legend =
    kind === "BP"
      ? [
          { key: "a", label: "Top number", swatch: <View style={{ width: 16, height: 2, borderRadius: 1, backgroundColor: t.seriesA }} /> },
          { key: "b", label: "Bottom number", swatch: <View style={{ width: 16, height: 2, borderRadius: 1, backgroundColor: t.seriesB }} /> },
        ]
      : [
          fasting.length ? { key: "a", label: "Fasting", swatch: <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: t.seriesA }} /> } : null,
          afterMeal.length ? { key: "b", label: "After a meal", swatch: <View style={{ width: 9, height: 9, borderRadius: 5, borderWidth: 2, borderColor: t.seriesB }} /> } : null,
          other.length ? { key: "c", label: "Other time", swatch: <View style={{ width: 9, height: 9, borderRadius: 5, borderWidth: 2, borderColor: t.inkMuted }} /> } : null,
        ].filter((l): l is NonNullable<typeof l> => !!l);

  return (
    <View
      accessible
      accessibilityLabel={`${KIND_NAME[kind]} chart: ${pts.length} ${pts.length === 1 ? "reading" : "readings"} from ${shortDate(toDay(new Date(pts[0].takenAt)))} to ${shortDate(toDay(new Date(last.takenAt)))}, latest ${readingValue(last)}. Every reading is listed below.`}
      style={{ marginTop: space(3) }}
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space(4), alignItems: "center" }}>
        {legend.map((l) => (
          <View key={l.key} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {l.swatch}
            <T v="small" muted>{l.label}</T>
          </View>
        ))}
      </View>
      <Text style={{ marginTop: space(2), minHeight: 20, fontFamily: sel ? font.semibold : font.regular, fontSize: 14, color: sel ? t.ink : t.inkMuted }}>
        {sel
          ? `${when(sel.takenAt)}: ${readingValue(sel)}${sel.kind === "SUGAR" && sel.context ? `, ${CONTEXT_WORD[sel.context].toLowerCase()}` : ""}${sel.pulse ? `, pulse ${sel.pulse}` : ""}`
          : "Tap the chart to read any day."}
      </Text>
      <View
        onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={pick}
        onResponderMove={pick}
        onResponderTerminationRequest={() => true}
        style={{ height: H, marginTop: space(1) }}
      >
        {w > 0 ? (
          <Svg width={w} height={H}>
            {/* The zone past the usual limit, washed and named. */}
            {kind === "BP" ? (
              <Rect x={PAD.left} y={PAD.top} width={innerW} height={Math.max(0, y(140) - PAD.top)} fill={t.redTint} opacity={0.6} />
            ) : (
              <>
                <Rect x={PAD.left} y={PAD.top} width={innerW} height={Math.max(0, y(180) - PAD.top)} fill={t.redTint} opacity={0.6} />
                <Rect x={PAD.left} y={y(70)} width={innerW} height={Math.max(0, PAD.top + innerH - y(70))} fill={t.redTint} opacity={0.6} />
              </>
            )}
            {/* Named in the margin beside their limit, clear of the lines. */}
            <SvgText x={w} y={y(kind === "BP" ? 140 : 180) - 12} fontSize={10} letterSpacing={1} fontFamily={font.cBold} fill={t.red} textAnchor="end">
              HIGH
            </SvgText>
            {kind === "SUGAR" ? (
              <SvgText x={w} y={y(70) + 19} fontSize={10} letterSpacing={1} fontFamily={font.cBold} fill={t.red} textAnchor="end">
                LOW
              </SvgText>
            ) : null}

            {limits.map((v) => (
              <Line key={v} x1={PAD.left} x2={PAD.left + innerW} y1={y(v)} y2={y(v)} stroke={t.rule} strokeWidth={1} />
            ))}
            {limits.map((v) => (
              <SvgText key={`l${v}`} x={w} y={y(v) + 4} fontSize={11} fontFamily={font.cSemibold} fill={t.inkMuted} textAnchor="end">
                {String(v)}
              </SvgText>
            ))}
            <Line x1={PAD.left} x2={PAD.left + innerW} y1={PAD.top + innerH} y2={PAD.top + innerH} stroke={t.rule} strokeWidth={1} />

            {sel ? <Line x1={x(new Date(sel.takenAt).getTime())} x2={x(new Date(sel.takenAt).getTime())} y1={PAD.top} y2={PAD.top + innerH} stroke={t.inkMuted} strokeWidth={1} /> : null}

            {kind === "BP" ? (
              <>
                <Path d={path(pts, (r) => r.systolic ?? 0)} stroke={t.seriesA} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
                <Path d={path(pts, (r) => r.diastolic ?? 0)} stroke={t.seriesB} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
                {showDots ? pts.slice(0, -1).flatMap((r) => [dot(r, r.systolic ?? 0, t.seriesA), dot(r, r.diastolic ?? 0, t.seriesB)]) : null}
                {dot(last, last.systolic ?? 0, t.seriesA, false, true)}
                {dot(last, last.diastolic ?? 0, t.seriesB, false, true)}
                {sel ? [ring(sel, sel.systolic ?? 0, t.seriesA), ring(sel, sel.diastolic ?? 0, t.seriesB)] : null}
              </>
            ) : (
              <>
                {fasting.length > 1 ? <Path d={path(fasting, (r) => r.sugar ?? 0)} stroke={t.seriesA} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
                {afterMeal.length > 1 ? <Path d={path(afterMeal, (r) => r.sugar ?? 0)} stroke={t.seriesB} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" opacity={0.55} /> : null}
                {other.map((r) => dot(r, r.sugar ?? 0, t.inkMuted, true))}
                {afterMeal.map((r) => dot(r, r.sugar ?? 0, t.seriesB, true))}
                {fasting.map((r) => dot(r, r.sugar ?? 0, t.seriesA))}
                {sel ? ring(sel, sel.sugar ?? 0, sel.context === "FASTING" ? t.seriesA : sel.context === "AFTER_MEAL" ? t.seriesB : t.inkMuted) : null}
              </>
            )}

            {/* The latest values, labelled at the end of the lines. */}
            {kind === "BP" ? (
              <>
                <SvgText x={x(new Date(last.takenAt).getTime())} y={y(last.systolic ?? 0) - 10} fontSize={12} fontFamily={font.cBold} fill={t.ink} textAnchor="middle">
                  {String(last.systolic)}
                </SvgText>
                <SvgText x={x(new Date(last.takenAt).getTime())} y={y(last.diastolic ?? 0) + 19} fontSize={12} fontFamily={font.cBold} fill={t.ink} textAnchor="middle">
                  {String(last.diastolic)}
                </SvgText>
              </>
            ) : null}

            <SvgText x={PAD.left} y={H - 6} fontSize={11} fontFamily={font.cSemibold} fill={t.inkMuted} textAnchor="start">
              {axisDate(pts[0].takenAt)}
            </SvgText>
            <SvgText x={PAD.left + innerW} y={H - 6} fontSize={11} fontFamily={font.cSemibold} fill={t.inkMuted} textAnchor="end">
              TODAY
            </SvgText>
          </Svg>
        ) : null}
      </View>
    </View>
  );
}
