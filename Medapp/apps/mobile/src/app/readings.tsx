import { useState } from "react";
import { View, Text, RefreshControl } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import type { ReadingDto, ReadingKind } from "@familyhealth/shared";
import { useMember, useReadings } from "../api/hooks";
import { canChange } from "../lib/roles";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { averageText, KIND_NAME, rangeNote } from "../lib/readings";
import { ReadingChart } from "../components/ReadingChart";
import { FlagWord, KIND_ART, ReadingRow, ReadingSheet, readingWhen } from "../components/readings";
import { Screen, TopBar, T, Segmented, SectionHead, SkeletonRows, ErrorRetry, EmptyState, Button } from "../ui";

const RANGES = [
  { key: "14", label: "2 weeks" },
  { key: "30", label: "30 days" },
  { key: "90", label: "90 days" },
] as const;
type Range = (typeof RANGES)[number]["key"];

export default function ReadingsScreen() {
  const params = useLocalSearchParams<{ memberId: string; kind?: string }>();
  const memberId = params.memberId;
  const kind: ReadingKind = params.kind === "SUGAR" ? "SUGAR" : "BP";
  const { t, font } = useTheme();
  const { member } = useMember(memberId);
  const [range, setRange] = useState<Range>("30");
  const q = useReadings(memberId, kind, Number(range));
  const [open, setOpen] = useState<ReadingDto | null>(null);
  const first = member?.name.split(" ")[0] ?? "";
  const latest = q.data?.[0];
  const avg = q.data ? averageText(q.data, 7) : null;
  const canAdd = canChange(useMember(memberId).family?.role);
  const add = () => router.push({ pathname: "/add-reading", params: { memberId, kind } });

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => q.refetch()} tintColor={t.ink} />}
      footer={canAdd ? <Button label="Add a reading" icon="plus" onPress={add} /> : undefined}
    >
      <TopBar title={first ? `${first}'s readings` : "Readings"} />
      <Segmented
        options={[
          { key: "BP", label: "Blood pressure" },
          { key: "SUGAR", label: "Blood sugar" },
        ]}
        value={kind}
        onChange={(k) => router.setParams({ kind: k })}
      />

      {q.isPending ? (
        <View style={{ marginTop: space(6) }}>
          <SkeletonRows rows={4} />
        </View>
      ) : q.isError ? (
        <ErrorRetry onRetry={() => q.refetch()} />
      ) : !latest ? (
        <EmptyState
          art={KIND_ART[kind]}
          title={range === "90" ? "No readings yet" : `No readings in the last ${RANGES.find((r) => r.key === range)?.label}`}
          text={`Write down ${first ? `${first}'s ` : ""}${KIND_NAME[kind].toLowerCase()} from a home monitor, and the readings build into a chart to show the doctor.`}
          action={range === "90" ? undefined : <Button label="Show 90 days" variant="secondary" onPress={() => setRange("90")} />}
        />
      ) : (
        <>
          <View style={{ marginTop: space(6) }}>
            <T v="caption" muted>Latest</T>
            <View style={{ flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", gap: space(2), marginTop: space(1) }}>
              <Text style={{ fontFamily: font.cBold, fontSize: 56, lineHeight: 58, color: t.ink }}>
                {kind === "BP" ? `${latest.systolic}/${latest.diastolic}` : String(latest.sugar)}
              </Text>
              <Text style={{ fontFamily: font.cMedium, fontSize: 18, color: t.inkMuted }}>{kind === "BP" ? "mmHg" : "mg/dL"}</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space(3), marginTop: space(1), flexWrap: "wrap" }}>
              <FlagWord flag={latest.flag} />
              <T v="small" muted>{readingWhen(latest.takenAt)}</T>
            </View>
            {avg ? <T v="small" muted style={{ marginTop: space(2) }}>{`Average over the last 7 days: ${avg}`}</T> : null}
          </View>

          <View style={{ marginTop: space(6) }}>
            <Segmented options={[...RANGES]} value={range} onChange={setRange} />
          </View>
          <ReadingChart readings={q.data} kind={kind} />
          <T v="small" muted style={{ marginTop: space(2) }}>{rangeNote(kind, first || undefined)}</T>

          <SectionHead title="Every reading" meta={`${q.data.length}`} />
          {q.data.map((r) => (
            <ReadingRow key={r.id} reading={r} onPress={() => setOpen(r)} />
          ))}
        </>
      )}

      {open ? <ReadingSheet reading={open} memberId={memberId} onClose={() => setOpen(null)} /> : null}
    </Screen>
  );
}
