import { useState } from "react";
import { View, Text, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Line, Path, Text as SvgText } from "react-native-svg";
import type { TrendDto } from "@familyhealth/shared";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { dayParts, MONTHS_SHORT } from "../lib/dates";
import { T } from "../ui";

const H = 132;
const PAD = { top: 18, bottom: 24, left: 4, right: 40 };

const shortLabel = (iso: string) => {
  const { d, m } = dayParts(iso.slice(0, 10));
  return `${d} ${MONTHS_SHORT[m]}`;
};

/**
 * A lab value over time, drawn like a ruled ledger: hairlines for the value range,
 * the line in blue ink, every reading labelled. Values never rely on the line alone.
 */
export function TrendChart({ series }: { series: TrendDto }) {
  const { t, font } = useTheme();
  const [w, setW] = useState(0);
  const pts = series.points;
  const last = pts[pts.length - 1];
  const prev = pts.length > 1 ? pts[pts.length - 2] : null;
  const delta = prev ? last.value - prev.value : 0;
  const unit = last.unit ? ` ${last.unit}` : "";

  const values = pts.map((p) => p.value);
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || Math.abs(max) * 0.1 || 1;
  const innerW = Math.max(1, w - PAD.left - PAD.right);
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (pts.length === 1 ? innerW / 2 : (i / (pts.length - 1)) * innerW);
  const y = (v: number) => PAD.top + (1 - (v - min) / span) * innerH;
  const d = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(" ");

  return (
    <View
      accessible
      accessibilityLabel={`${series.testName}: ${pts.map((p) => `${shortLabel(p.date)} ${p.value}${unit}`).join(", ")}`}
      style={{ paddingVertical: space(4), borderBottomWidth: 1, borderColor: t.rule }}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}>
          <T v="strong">{series.testName}</T>
          <T v="small" muted>
            {prev ? `${delta === 0 ? "No change" : delta > 0 ? `Up ${fmt(delta)}` : `Down ${fmt(-delta)}`} since ${shortLabel(prev.date)}` : `One reading so far`}
          </T>
        </View>
        <Text style={{ fontFamily: font.cBold, fontSize: 30, color: t.ink, fontVariant: ["tabular-nums"] }}>
          {fmt(last.value)}
          <Text style={{ fontFamily: font.cMedium, fontSize: 15, color: t.inkMuted }}>{unit}</Text>
        </Text>
      </View>
      <View onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)} style={{ height: H, marginTop: space(2) }}>
        {w > 0 ? (
          <Svg width={w} height={H}>
            {[max, (max + min) / 2, min].map((v, i) => (
              <Line key={i} x1={0} x2={w} y1={y(v)} y2={y(v)} stroke={t.rule} strokeWidth={1} />
            ))}
            {[max, min].map((v, i) => (
              <SvgText key={i} x={w} y={y(v) - 4} fontSize={11} fontFamily={font.cSemibold} fill={t.inkMuted} textAnchor="end">
                {fmt(v)}
              </SvgText>
            ))}
            <Path d={d} stroke={t.blue} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {pts.map((p, i) => (
              <Circle key={i} cx={x(i)} cy={y(p.value)} r={i === pts.length - 1 ? 5 : 3.5} fill={i === pts.length - 1 ? t.blue : t.paper} stroke={t.blue} strokeWidth={2} />
            ))}
            {pts.map((p, i) => (
              <SvgText
                key={`l${i}`}
                x={x(i)}
                y={H - 6}
                fontSize={11}
                fontFamily={font.cSemibold}
                fill={t.inkMuted}
                textAnchor={i === 0 && pts.length > 1 ? "start" : i === pts.length - 1 && pts.length > 1 ? "end" : "middle"}
              >
                {shortLabel(p.date).toUpperCase()}
              </SvgText>
            ))}
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}
