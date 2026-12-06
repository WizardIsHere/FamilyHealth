import { useRef, useState } from "react";
import { View, Text, TextInput, Platform } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { readingFlag, type ReadingKind, type SugarContext } from "@familyhealth/shared";
import { ApiError } from "../api/client";
import { useAddReading, useMember } from "../api/hooks";
import { useSession } from "../stores/session";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { addDays, hhmmLabel, todayDay, parseDay } from "../lib/dates";
import { hhmmOf } from "../lib/doseTime";
import { CONTEXT_WORD, FLAG_WORD, urgentAdvice } from "../lib/readings";
import { TimeSheet } from "../components/calendar";
import { FlagWord } from "../components/readings";
import { Screen, TopBar, T, Field, Chip, ChipRow, Button, InlineError, Segmented, Notice } from "../ui";

type When = { kind: "now" } | { kind: "earlier" | "yesterday"; hhmm: string };

const num = (s: string) => (/^\d+$/.test(s) ? Number(s) : null);

/** A big number box, like the monitor's display. */
function NumberBox({ label, value, onChange, inputRef, onSubmit, error }: { label: string; value: string; onChange: (v: string) => void; inputRef?: React.Ref<TextInput>; onSubmit?: () => void; error?: boolean }) {
  const { t, font } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ flex: 1 }}>
      <T v="caption" muted>{label}</T>
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={(v) => onChange(v.replace(/\D/g, "").slice(0, 3))}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={3}
        returnKeyType={onSubmit ? "next" : "done"}
        onSubmitEditing={onSubmit}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={label}
        placeholder="000"
        placeholderTextColor={t.placeholder}
        selectionColor={t.blue}
        style={[
          {
            fontFamily: font.cBold,
            fontSize: 48,
            lineHeight: 56,
            color: t.ink,
            paddingVertical: space(1),
            borderBottomWidth: focused ? 2 : 1,
            borderColor: error ? t.red : focused ? t.blue : t.ink,
            fontVariant: ["tabular-nums"],
          },
          Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null,
        ]}
      />
    </View>
  );
}

export default function AddReading() {
  const params = useLocalSearchParams<{ memberId: string; kind?: string }>();
  const memberId = params.memberId;
  const { t, font } = useTheme();
  const { member } = useMember(memberId);
  const first = member?.name.split(" ")[0];
  const self = useSession((s) => s.memberMode);
  const [kind, setKind] = useState<ReadingKind>(params.kind === "SUGAR" ? "SUGAR" : "BP");
  const [sys, setSys] = useState("");
  const [dia, setDia] = useState("");
  const [pulse, setPulse] = useState("");
  const [sugar, setSugar] = useState("");
  const [context, setContext] = useState<SugarContext | null>(null);
  const [when, setWhen] = useState<When>({ kind: "now" });
  const [timeSheet, setTimeSheet] = useState<"earlier" | "yesterday" | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const diaRef = useRef<TextInput>(null);
  const save = useAddReading(memberId);

  const s = num(sys);
  const d = num(dia);
  const v = num(sugar);
  const complete = kind === "BP" ? s !== null && d !== null && s >= 60 && d >= 30 && s > d : v !== null && v >= 20 && context !== null;
  const flag = complete ? readingFlag({ kind, systolic: s, diastolic: d, sugar: v, context }) : null;
  const advice = flag ? urgentAdvice(kind, flag) : null;

  const takenAt = (): Date | null => {
    if (when.kind === "now") return new Date();
    const day = when.kind === "earlier" ? todayDay() : addDays(todayDay(), -1);
    const [h, m] = when.hhmm.split(":").map(Number);
    const at = parseDay(day);
    at.setHours(h, m, 0, 0);
    return at.getTime() > Date.now() + 60 * 1000 ? null : at;
  };

  const submit = () => {
    setError(null);
    if (kind === "BP") {
      if (s === null || d === null) return setError("Write both numbers from the monitor's screen.");
      if (s <= d) return setError("The top number is always the bigger one. Check the order.");
    } else {
      if (v === null) return setError("Write the number from the meter's screen.");
      if (!context) return setError("Choose when it was taken: fasting, after a meal, or another time.");
    }
    const at = takenAt();
    if (!at) return setError("That time hasn't come yet. Choose an earlier time.");
    const common = { takenAt: at.toISOString(), note: note.trim() || undefined };
    const input =
      kind === "BP"
        ? { kind, systolic: s!, diastolic: d!, pulse: num(pulse) ?? undefined, ...common }
        : { kind, sugar: v!, context: context!, ...common };
    save.mutate(input, {
      onSuccess: () => (router.canGoBack() ? router.back() : router.replace({ pathname: "/readings", params: { memberId, kind } })),
    });
  };

  const whenLabel = (k: "earlier" | "yesterday") =>
    when.kind === k ? `${k === "earlier" ? "Earlier today" : "Yesterday"}, ${hhmmLabel(when.hhmm)}` : k === "earlier" ? "Earlier today" : "Yesterday";

  return (
    <Screen footer={<Button label="Save reading" icon="check" onPress={submit} loading={save.isPending} />}>
      <TopBar title={self ? "Write down a reading" : first ? `New reading for ${first}` : "New reading"} onBack={() => router.back()} />
      <Segmented
        options={[
          { key: "BP", label: "Blood pressure" },
          { key: "SUGAR", label: "Blood sugar" },
        ]}
        value={kind}
        onChange={(k) => {
          setKind(k);
          setError(null);
        }}
      />

      {kind === "BP" ? (
        <>
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space(3), marginTop: space(6) }}>
            <NumberBox
              label="Top number"
              value={sys}
              onChange={(x) => {
                setSys(x);
                if (x.length === 3) diaRef.current?.focus();
              }}
              onSubmit={() => diaRef.current?.focus()}
              error={!!error && s === null}
            />
            <Text style={{ fontFamily: font.cBold, fontSize: 48, lineHeight: 64, color: t.inkMuted }}>/</Text>
            <NumberBox label="Bottom number" value={dia} onChange={setDia} inputRef={diaRef} error={!!error && d === null} />
          </View>
          <T v="small" muted style={{ marginTop: space(2) }}>As the monitor shows them: systolic on top, diastolic below.</T>
          <Field label="Pulse (optional)" value={pulse} onChangeText={(x) => setPulse(x.replace(/\D/g, "").slice(0, 3))} keyboardType="number-pad" inputMode="numeric" placeholder="Beats a minute" />
        </>
      ) : (
        <>
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space(3), marginTop: space(6) }}>
            <NumberBox label="Blood sugar" value={sugar} onChange={setSugar} error={!!error && v === null} />
            <Text style={{ flex: 1, fontFamily: font.cMedium, fontSize: 20, lineHeight: 64, color: t.inkMuted }}>mg/dL</Text>
          </View>
          <T v="caption" muted style={{ marginTop: space(6) }}>When was it taken</T>
          <ChipRow>
            {(["FASTING", "AFTER_MEAL", "RANDOM"] as const).map((c) => (
              <Chip key={c} label={CONTEXT_WORD[c]} selected={context === c} onPress={() => setContext(c)} />
            ))}
          </ChipRow>
          <T v="small" muted style={{ marginTop: space(1) }}>Fasting means before eating in the morning. After a meal means about two hours after.</T>
        </>
      )}

      {flag ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space(2), marginTop: space(4) }} accessibilityLiveRegion="polite">
          <FlagWord flag={flag} />
          <T v="small" muted>{flag === "NORMAL" ? "Within the usual target" : `${FLAG_WORD[flag]} against the usual target`}</T>
        </View>
      ) : null}
      {advice ? <Notice tone="urgent" title={FLAG_WORD[flag!]} text={advice} /> : null}

      <T v="caption" muted style={{ marginTop: space(6) }}>Measured</T>
      <ChipRow>
        <Chip label="Just now" selected={when.kind === "now"} onPress={() => setWhen({ kind: "now" })} />
        <Chip label={whenLabel("earlier")} icon="clock" selected={when.kind === "earlier"} onPress={() => setTimeSheet("earlier")} />
        <Chip label={whenLabel("yesterday")} icon="clock" selected={when.kind === "yesterday"} onPress={() => setTimeSheet("yesterday")} />
      </ChipRow>

      <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="After a walk, felt dizzy, new monitor" maxLength={200} />

      <InlineError text={error ?? (save.error ? (save.error instanceof ApiError ? save.error.message : "Could not save. Check your connection and try again.") : undefined)} />

      <TimeSheet
        visible={!!timeSheet}
        title={timeSheet === "yesterday" ? "Yesterday at" : "Today at"}
        value={when.kind !== "now" ? when.hhmm : hhmmOf(new Date(Date.now() - 3600 * 1000).toISOString())}
        onClose={() => setTimeSheet(null)}
        onChange={(hhmm) => {
          setWhen({ kind: timeSheet!, hhmm });
          setTimeSheet(null);
        }}
      />
    </Screen>
  );
}
