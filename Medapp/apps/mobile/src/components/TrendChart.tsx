import { View, Platform } from "react-native";
import { CartesianChart, Line } from "victory-native";
import type { TrendDto } from "@familyhealth/shared";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { Body, Card } from "../ui";

export function TrendChart({ series }: { series: TrendDto }) {
  const { t, font } = useTheme();
  const last = series.points[series.points.length - 1];

  return (
    <Card>
      <Body>{series.testName}</Body>
      <View style={{ height: 140, marginVertical: space(2) }}>
        {Platform.OS === "web" ? <WebBarFallback series={series} /> : <SkiaLineChart series={series} />}
      </View>
      <Body muted style={{ fontFamily: font.medium }}>
        {last.date}: {last.value}
        {last.unit ? ` ${last.unit}` : ""}
      </Body>
    </Card>
  );
}

function SkiaLineChart({ series }: { series: TrendDto }) {
  const { t } = useTheme();
  const data = series.points.map((p, i) => ({ x: i, y: p.value }));
  return (
    <CartesianChart data={data} xKey="x" yKeys={["y"]} domainPadding={{ left: 16, right: 16, top: 16, bottom: 8 }}>
      {({ points }) => <Line points={points.y} color={t.accent} strokeWidth={3} curveType="natural" />}
    </CartesianChart>
  );
}

// ponytail: victory-native renders via @shopify/react-native-skia, which needs a
// CanvasKit/WASM bootstrap on web that this app doesn't set up (mobile is the real
// target platform). Web gets a plain bar fallback instead of a blank crashed screen.
function WebBarFallback({ series }: { series: TrendDto }) {
  const { t } = useTheme();
  const max = Math.max(...series.points.map((p) => p.value));
  const min = Math.min(...series.points.map((p) => p.value));
  const range = max - min || 1;
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space(2), flex: 1 }}>
      {series.points.map((p, i) => (
        <View key={i} style={{ alignItems: "center", flex: 1 }}>
          <View
            style={{
              width: "100%",
              height: 8 + ((p.value - min) / range) * 100,
              backgroundColor: t.accent,
              borderRadius: 4,
            }}
          />
        </View>
      ))}
    </View>
  );
}
