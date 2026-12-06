import { View, Text, ActivityIndicator } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import type { LabFlag, LabResultDto } from "@familyhealth/shared";
import { useReport, useMember } from "../api/hooks";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { dayParts, MONTHS, WEEKDAYS } from "../lib/dates";
import { flagCounts } from "../components/rows";
import { Icon, type IconName } from "../components/Icon";
import { Art } from "../components/Art";
import { TearOffLeaf } from "../components/calendar";
import { Screen, TopBar, SectionHead, T, Notice, Button, SkeletonRows, ErrorRetry } from "../ui";

const ORDER: Record<LabFlag, number> = { CRITICAL: 0, HIGH: 1, LOW: 1, UNKNOWN: 2, NORMAL: 3 };

function FlagWord({ flag }: { flag: LabFlag }) {
  const { t, font } = useTheme();
  const map: Record<LabFlag, { label: string; icon: IconName; color: string; text: string }> = {
    CRITICAL: { label: "Critical", icon: "urgent", color: t.red, text: t.red },
    HIGH: { label: "High", icon: "attention", color: t.saffron, text: t.ink },
    LOW: { label: "Low", icon: "attention", color: t.saffron, text: t.ink },
    NORMAL: { label: "Normal", icon: "check", color: t.green, text: t.green },
    UNKNOWN: { label: "Not rated", icon: "info", color: t.inkMuted, text: t.inkMuted },
  };
  const m = map[flag];
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Icon name={m.icon} size={15} color={m.color} strokeWidth={2.2} />
      <Text style={{ fontFamily: font.cBold, fontSize: 13, letterSpacing: 1.2, textTransform: "uppercase", color: m.text }}>{m.label}</Text>
    </View>
  );
}

function ResultRow({ r }: { r: LabResultDto }) {
  const { t, font } = useTheme();
  const range = r.refLow !== null && r.refHigh !== null ? `Normal ${r.refLow} to ${r.refHigh}` : r.refHigh !== null ? `Normal below ${r.refHigh}` : r.refLow !== null ? `Normal above ${r.refLow}` : "No range on the report";
  const out = r.flag !== "NORMAL" && r.flag !== "UNKNOWN";
  return (
    <View
      accessible
      accessibilityLabel={`${r.testName}: ${r.value}${r.unit ? ` ${r.unit}` : ""}, ${r.flag.toLowerCase()}. ${range}`}
      style={{ flexDirection: "row", alignItems: "center", paddingVertical: space(3), minHeight: 64, borderBottomWidth: 1, borderColor: t.rule }}
    >
      <View style={{ flex: 1, paddingRight: space(3) }}>
        <T v="strong">{r.testName}</T>
        <T v="small" muted>{range}</T>
      </View>
      <View style={{ alignItems: "flex-end", gap: 2 }}>
        <Text style={{ fontFamily: font.cBold, fontSize: 24, color: r.flag === "CRITICAL" ? t.red : t.ink, fontVariant: ["tabular-nums"] }}>
          {r.value}
          {r.unit ? <Text style={{ fontFamily: font.cMedium, fontSize: 14, color: t.inkMuted }}>{` ${r.unit}`}</Text> : null}
        </Text>
        {out || r.flag === "UNKNOWN" ? <FlagWord flag={r.flag} /> : <FlagWord flag="NORMAL" />}
      </View>
    </View>
  );
}

export default function Report() {
  const { reportId } = useLocalSearchParams<{ reportId: string }>();
  const { t, font } = useTheme();
  const report = useReport(reportId);
  const { member } = useMember(report.data?.memberId);

  if (report.isPending) return <Screen><TopBar /><SkeletonRows rows={6} /></Screen>;
  if (report.isError || !report.data) return <Screen><TopBar /><ErrorRetry text="Could not load this report." onRetry={() => report.refetch()} /></Screen>;

  const r = report.data;
  const date = (r.reportDate ?? r.createdAt).slice(0, 10);
  const { d, m, y, dow } = dayParts(date);
  const { critical, outside } = flagCounts(r);
  const sorted = [...r.results].sort((a, b) => ORDER[a.flag] - ORDER[b.flag]);
  const busy = r.status === "UPLOADED" || r.status === "PROCESSING";

  return (
    <Screen>
      <TopBar title={member ? `${member.name}'s report` : "Lab report"} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: space(4), paddingTop: space(1), paddingBottom: space(4) }}>
        <TearOffLeaf day={date} width={84} />
        <View style={{ flex: 1 }}>
          <T v="title">Lab report</T>
          <T v="small" muted style={{ marginTop: 2 }}>{`${WEEKDAYS[dow]}, ${d} ${MONTHS[m]} ${y}`}</T>
        </View>
        <Art name="test_tube" size={48} />
      </View>

      {busy ? (
        <View style={{ paddingVertical: space(8), alignItems: "flex-start", gap: space(3) }}>
          <ActivityIndicator color={t.blue} />
          <T v="strong">Reading the report</T>
          <T muted>Finding each value and checking it against the normal range. This page updates on its own.</T>
        </View>
      ) : r.status === "FAILED" ? (
        <View>
          <Notice tone="urgent" title="Could not read this photo" text="Try again with the whole page flat, in good light, without glare." />
          {member ? <Button label="Upload again" icon="camera" onPress={() => router.replace({ pathname: "/upload-report", params: { memberId: member.id } })} /> : null}
        </View>
      ) : (
        <>
          {critical || outside ? (
            <View style={{ flexDirection: "row", gap: space(2), paddingVertical: space(2) }}>
              {critical ? <Tally n={critical} label="Critical" color={t.red} bg={t.redTint} /> : null}
              {outside ? <Tally n={outside} label="Outside range" color={t.ink} bg={t.saffronTint} /> : null}
              <Tally n={r.results.length - critical - outside} label="In range" color={t.green} bg={t.greenTint} />
            </View>
          ) : null}

          {r.summary ? (
            <View>
              <SectionHead title="In plain words" />
              <T style={{ marginTop: space(3), fontSize: 17, lineHeight: 26 }}>{r.summary.replace(/\s*This is not medical advice[\s\S]*$/i, "").trim()}</T>
            </View>
          ) : null}

          <SectionHead title="Results" meta={`${r.results.length} values`} />
          {sorted.map((res, i) => (
            <ResultRow key={i} r={res} />
          ))}
        </>
      )}

      <Notice text="Generated to help you understand the report. It is not medical advice. Discuss results, especially anything marked critical, with a doctor." />
    </Screen>
  );
}

function Tally({ n, label, color, bg }: { n: number; label: string; color: string; bg: string }) {
  const { font } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: bg, borderRadius: 16, paddingVertical: space(3), paddingHorizontal: space(3) }}>
      <Text style={{ fontFamily: font.cBold, fontSize: 34, lineHeight: 36, color, fontVariant: ["tabular-nums"] }}>{n}</Text>
      <T v="caption" color={color}>{label}</T>
    </View>
  );
}
