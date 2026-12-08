import { useEffect } from "react";
import { View, Text, Pressable, RefreshControl, useWindowDimensions, Platform, BackHandler } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMemberDoses, useMember, useDoseAction, useAppointments, useReadings, useSetMemberLanguage } from "../api/hooks";
import { useSession } from "../stores/session";
import { useTheme } from "../theme/useTheme";
import { space, slotHues, memberTouch } from "../theme/tokens";
import { todayDay, clock, dayParts, slotOf, WEEKDAYS, MONTHS } from "../lib/dates";
import { DoseRow, doseState } from "../components/rows";
import { Art, formArt } from "../components/Art";
import { TearOffLeaf } from "../components/calendar";
import { Screen, SectionHead, T, Button, SkeletonRows, ErrorRetry, EmptyState, Segmented } from "../ui";
import { amountText, doseSentence } from "../lib/doseWords";
import { speak, stopSpeaking, useSpeech } from "../lib/speech";
import { useLang } from "../stores/lang";
import { LANGS, MONTHS_HI, SPEECH_LANG, WEEKDAYS_HI, greetingKey, translate, type Lang } from "../lib/i18n";

/** Display size that keeps the longest word of a medicine name on one line inside the next-dose card. */
function nameSize(name: string, screenWidth: number) {
  const inner = Math.min(screenWidth, 640) - space(5) * 4; // page gutters + card padding
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length), 1);
  return Math.max(32, Math.min(56, Math.floor(inner / (longest * 0.6))));
}

// Member Mode: one person, today only, large type, one big button per dose.
export default function MemberMode() {
  const params = useLocalSearchParams<{ memberId?: string }>();
  const { memberModeId, setMemberMode } = useSession();
  const memberId = params.memberId ?? memberModeId ?? undefined;
  const { t, font, dark } = useTheme();
  const today = todayDay();
  const { member, family } = useMember(memberId);
  const doses = useMemberDoses(memberId, today);
  const act = useDoseAction();
  const { width } = useWindowDimensions();
  // The person's own language; until their profile is in, the one this phone remembers.
  const remembered = useLang((s) => s.lang);
  const lang: Lang = member?.language ?? remembered;
  const tr = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => translate(lang, key, vars);
  const setLanguage = useSetMemberLanguage(memberId);
  const appts = useAppointments(memberId);
  // Someone who has checked their blood pressure or sugar this month gets a button to write it down.
  const bp = useReadings(memberId, "BP", 30);
  const sugar = useReadings(memberId, "SUGAR", 30);
  const visit = (appts.data ?? []).find((a) => a.date === today && new Date(a.startsAt).getTime() > Date.now() - 2 * 3600 * 1000);
  const writeDown = (kind: "BP" | "SUGAR") => router.push({ pathname: "/add-reading", params: { memberId, kind } });

  // Android's back button stays in Member Mode when there is a screen behind it to fall
  // back to; with nothing behind, it closes the app as usual. Only the press and hold exits.
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => router.canGoBack());
    return () => sub.remove();
  }, []);

  // Keep "due now" honest while the phone sits on the table.
  useEffect(() => {
    const id = setInterval(() => doses.refetch(), 60_000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memberId]);

  const list = doses.data ?? [];
  const next = list.find((d) => doseState(d) === "PENDING") ?? list.find((d) => doseState(d) === "UPCOMING");
  const taken = list.filter((d) => d.status === "TAKEN").length;
  const { m, dow } = dayParts(today);
  const first = member?.name.split(" ")[0] ?? "";
  const sh = next ? slotHues[slotOf(next.dueAt)][dark ? "dark" : "light"] : null;
  const speaking = useSpeech((s) => s.speaking);
  const autoRead = useSpeech((s) => s.autoRead);
  const sentence = next
    ? doseSentence(next, { dueNow: doseState(next) === "PENDING", time: `${clock(next.dueAt).time} ${clock(next.dueAt).meridiem}`, lang })
    : null;

  // Opened from a dose reminder: say the dose once, so nobody has to read small print first.
  useEffect(() => {
    if (sentence && autoRead && useSpeech.getState().takeAutoRead()) speak(sentence, SPEECH_LANG[lang]);
  }, [sentence, autoRead]);
  useEffect(() => stopSpeaking, []);

  const exit = () => {
    setMemberMode(false);
    router.replace("/today");
  };

  return (
    <Screen refreshControl={<RefreshControl refreshing={doses.isRefetching} onRefresh={() => doses.refetch()} tintColor={t.ink} />}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space(4), paddingTop: space(3), paddingBottom: space(2) }}>
        <TearOffLeaf day={today} width={104} />
        <View style={{ flex: 1 }}>
          <T v="title" numberOfLines={3}>{`${tr(greetingKey(new Date().getHours()))}${first ? `, ${first}` : ""}`}</T>
          <Text style={{ fontFamily: font.cSemibold, fontSize: 20, letterSpacing: 2, color: dow === 0 ? t.red : t.inkMuted, textTransform: "uppercase", marginTop: 4 }}>
            {lang === "hi" ? `${WEEKDAYS_HI[dow]}, ${MONTHS_HI[m]}` : `${WEEKDAYS[dow]}, ${MONTHS[m]}`}
          </Text>
        </View>
      </View>

      {doses.isPending ? (
        <SkeletonRows rows={3} />
      ) : doses.isError ? (
        <ErrorRetry onRetry={() => doses.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState art="pill" title={tr("noMedsTitle")} text={tr("noMedsText")} />
      ) : (
        <>
          {next && sh ? (
            <View accessibilityLiveRegion="polite" style={{ marginTop: space(4), padding: space(5), borderRadius: 28, backgroundColor: sh.tint }}>
              <Text accessibilityRole="header" style={{ fontFamily: font.cBold, fontSize: 22, letterSpacing: 2.4, textTransform: "uppercase", color: sh.ink }}>
                {doseState(next) === "PENDING" ? tr("takeNow") : tr("nextMedicine")}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space(3) }}>
                <Text style={{ flex: 1, fontFamily: font.cBold, fontSize: 64, lineHeight: 68, color: t.ink, marginTop: space(2), fontVariant: ["tabular-nums"] }}>
                  {clock(next.dueAt).time}
                  <Text style={{ fontSize: 28, color: sh.ink }}>{` ${clock(next.dueAt).meridiem}`}</Text>
                </Text>
                <Art name={formArt(next.form)} size={84} />
              </View>
              <T v="display" color={t.blue} style={{ fontFamily: font.bold, fontSize: nameSize(next.medicationName, width), lineHeight: Math.round(nameSize(next.medicationName, width) * 1.1) }}>{next.medicationName}</T>
              <T style={{ marginTop: space(1) }} color={sh.ink}>
                {[next.strength, amountText(next.quantity, next.form), next.instructions].filter(Boolean).join(", ")}
              </T>
              <Button
                variant="secondary"
                icon={speaking ? "stop" : "speaker"}
                label={speaking ? tr("stopReading") : tr("readAloud")}
                accessibilityLabel={speaking ? "Stop reading" : `Read aloud: ${next.medicationName}`}
                onPress={() => (speaking ? stopSpeaking() : sentence && speak(sentence, SPEECH_LANG[lang]))}
              />
              {doseState(next) === "PENDING" ? (
                <Button
                  label={tr("tookIt")}
                  icon="check"
                  big
                  loading={act.isPending && act.variables?.id === next.id}
                  onPress={() => act.mutate({ id: next.id, action: "take" })}
                />
              ) : (
                <T color={sh.ink} style={{ marginTop: space(3) }}>{tr("nothingNow")}</T>
              )}
            </View>
          ) : (
            <View style={{ marginTop: space(4), padding: space(5), flexDirection: "row", gap: space(4), alignItems: "center", borderRadius: 28, backgroundColor: t.greenTint }}>
              <Art name="party_popper" size={72} />
              <T v="title" style={{ flex: 1 }}>{tr("allDone")}</T>
            </View>
          )}

          <SectionHead title={tr("today")} meta={tr("takenOf", { a: taken, b: list.length })} />
          {list.map((dose) => (
            <DoseRow key={dose.id} dose={dose} />
          ))}
        </>
      )}

      {visit ? (
        <View accessible accessibilityLabel={`Doctor today at ${clock(visit.startsAt).time} ${clock(visit.startsAt).meridiem}: ${visit.doctor}${visit.place ? `, ${visit.place}` : ""}`} style={{ marginTop: space(6), padding: space(5), flexDirection: "row", gap: space(4), alignItems: "center", borderRadius: 28, backgroundColor: t.blueTint }}>
          <Art name="stethoscope" size={64} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: font.cBold, fontSize: 20, letterSpacing: 2.2, textTransform: "uppercase", color: t.blue }}>{tr("doctorToday")}</Text>
            <Text style={{ fontFamily: font.cBold, fontSize: 44, lineHeight: 48, color: t.ink, fontVariant: ["tabular-nums"] }}>
              {clock(visit.startsAt).time}
              <Text style={{ fontSize: 22, color: t.inkMuted }}>{` ${clock(visit.startsAt).meridiem}`}</Text>
            </Text>
            <T v="strong">{visit.doctor}</T>
            {visit.place ? <T muted>{visit.place}</T> : null}
          </View>
        </View>
      ) : null}

      {bp.data?.length || sugar.data?.length ? <SectionHead title={tr("writeDown")} /> : null}
      {bp.data?.length ? <Button label={tr("myBp")} icon="plus" variant="secondary" big onPress={() => writeDown("BP")} /> : null}
      {sugar.data?.length ? <Button label={tr("mySugar")} icon="plus" variant="secondary" big onPress={() => writeDown("SUGAR")} /> : null}

      <View style={{ marginTop: space(6) }}>
        <Button label={tr("myCard")} icon="urgent" variant="secondary" big onPress={() => router.push({ pathname: "/emergency", params: { memberId } })} />
      </View>

      {family && family.role !== "VIEWER" ? (
        <View style={{ marginTop: space(10) }}>
          <T v="caption" muted>भाषा · Language</T>
          <Segmented big options={LANGS.map((l) => ({ key: l.key, label: l.native }))} value={lang} onChange={(l) => l !== lang && setLanguage.mutate(l)} />
        </View>
      ) : null}

      <Pressable
        onLongPress={exit}
        delayLongPress={1200}
        accessibilityRole="button"
        accessibilityLabel="Exit Member Mode"
        accessibilityHint="Press and hold for one second"
        accessibilityActions={[{ name: "activate", label: "Exit Member Mode" }]}
        onAccessibilityAction={exit}
        style={({ pressed }) => ({ marginTop: space(12), minHeight: memberTouch, alignItems: "center", justifyContent: "center", borderTopWidth: 1, borderColor: t.rule, opacity: pressed ? 0.5 : 1 })}
      >
        <T v="small" muted>{tr("exitHint")}</T>
      </Pressable>
    </Screen>
  );
}
