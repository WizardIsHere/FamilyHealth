import { useState } from "react";
import { View, Text, Platform } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useAdherence, useAppointments, useMedications, useMember, useReadings, useReports } from "../api/hooks";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { addMonths, todayDay } from "../lib/dates";
import { buildVisitSummary, visitSummaryHtml, type SummarySection } from "../lib/visitSummary";
import { printHtml, sharePdf } from "../lib/printHtml";
import { Screen, TopBar, T, Button, SkeletonRows, ErrorRetry, InlineError } from "../ui";

function Section({ s }: { s: SummarySection }) {
  const { t, font } = useTheme();
  const cols = s.table?.head.length ?? 0;
  // The first column reads as the row's name; give it more room.
  const flex = (i: number) => (i === 0 ? 1.4 : cols === 4 && i === 3 ? 0.7 : 1);
  return (
    <View style={{ marginTop: space(6) }}>
      <View style={{ paddingBottom: space(1.5), borderBottomWidth: 1, borderColor: t.ink }}>
        <T v="heading">{s.title}</T>
      </View>
      {s.empty ? <T muted style={{ marginTop: space(2) }}>{s.empty}</T> : null}
      {s.lines?.map((l) => (
        <T key={l} style={{ marginTop: space(2) }}>{l}</T>
      ))}
      {s.table ? (
        <View style={{ marginTop: space(2) }}>
          <View style={{ flexDirection: "row", paddingVertical: space(1.5), borderBottomWidth: 1, borderColor: t.rule }}>
            {s.table.head.map((h, i) => (
              <Text key={`${h}${i}`} style={{ flex: flex(i), fontFamily: font.cSemibold, fontSize: 12, letterSpacing: 1, textTransform: "uppercase", color: t.inkMuted }}>{h}</Text>
            ))}
          </View>
          {s.table.rows.map((r, ri) => {
            const strong = s.table!.strong?.includes(ri);
            return (
              <View key={ri} style={{ flexDirection: "row", paddingVertical: space(2), borderBottomWidth: 1, borderColor: t.rule, gap: space(2) }}>
                {r.map((c, i) => (
                  <T key={i} v={strong ? "strong" : "small"} style={{ flex: flex(i) }}>{c}</T>
                ))}
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

// One page for the doctor, previewed here and printed or shared as a PDF.
export default function VisitSummaryScreen() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const { t } = useTheme();
  const today = todayDay();
  const month = today.slice(0, 7);
  const { member, isPending: memberPending } = useMember(memberId);
  const meds = useMedications(memberId);
  const thisMonth = useAdherence(memberId, month);
  const lastMonth = useAdherence(memberId, addMonths(`${month}-01`, -1).slice(0, 7));
  const bp = useReadings(memberId, "BP", 30);
  const sugar = useReadings(memberId, "SUGAR", 30);
  const reports = useReports(memberId);
  const appts = useAppointments(memberId);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const queries = [meds, thisMonth, lastMonth, bp, sugar, reports, appts];
  if (memberPending || queries.some((q) => q.isPending))
    return (
      <Screen>
        <TopBar title="Summary for the doctor" />
        <SkeletonRows rows={6} />
      </Screen>
    );
  if (!member || queries.some((q) => q.isError))
    return (
      <Screen>
        <TopBar title="Summary for the doctor" />
        <ErrorRetry onRetry={() => queries.forEach((q) => q.refetch())} />
      </Screen>
    );

  const summary = buildVisitSummary({
    member,
    meds: meds.data ?? [],
    adherence: [...(lastMonth.data?.days ?? []), ...(thisMonth.data?.days ?? [])],
    bp: bp.data ?? [],
    sugar: sugar.data ?? [],
    reports: reports.data ?? [],
    appointments: appts.data ?? [],
    today: thisMonth.data?.today ?? today,
  });
  const html = visitSummaryHtml(summary);
  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    setFailed(false);
    try {
      await f();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const footer =
    Platform.OS === "web" ? (
      <Button label="Print or save as PDF" icon="download" loading={busy} onPress={() => run(() => printHtml(html))} />
    ) : (
      <>
        <Button label="Share as PDF" icon="share" loading={busy} onPress={() => run(() => sharePdf(html, `${member.name}: summary for the doctor`))} />
        <Button label="Print" icon="document" variant="secondary" onPress={() => run(() => printHtml(html))} />
      </>
    );

  return (
    <Screen footer={footer}>
      <TopBar title="Summary for the doctor" />
      <View style={{ marginTop: space(2), paddingTop: space(3), borderTopWidth: 6, borderColor: t.red }}>
        <T v="title" style={{ fontSize: 32, lineHeight: 36 }}>{summary.title}</T>
        <T v="caption" muted style={{ marginTop: space(1) }}>{summary.subtitle}</T>
      </View>
      {summary.sections.map((s) => (
        <Section key={s.title} s={s} />
      ))}
      <T v="small" muted style={{ marginTop: space(6) }}>{summary.footer}</T>
      <InlineError text={failed ? "Could not make the page. Try again." : undefined} />
    </Screen>
  );
}
