import { useEffect, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../api/client";
import { useMedications, useMember } from "../api/hooks";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { hhmmLabel, todayDay, longDate, addDays } from "../lib/dates";
import { TimeSheet, CalendarSheet, WeekdayPicker } from "../components/calendar";
import { Screen, TopBar, T, Field, Chip, ChipRow, Stepper, PickerField, Button, InlineError, Toggle, Sheet, SkeletonRows } from "../ui";

const PRESETS = [
  { label: "Morning", time: "08:00" },
  { label: "Afternoon", time: "14:00" },
  { label: "Evening", time: "18:00" },
  { label: "Night", time: "21:00" },
];
const FORMS = ["Tablet", "Capsule", "Syrup", "Drops", "Inhaler", "Injection"];
const NOTES = ["After food", "Before food", "With water", "At bedtime"];

export default function MedicationForm() {
  const { memberId, medicationId } = useLocalSearchParams<{ memberId: string; medicationId?: string }>();
  const { t } = useTheme();
  const qc = useQueryClient();
  const { member } = useMember(memberId);
  const meds = useMedications(memberId);
  const existing = medicationId ? meds.data?.find((m) => m.id === medicationId) : undefined;
  const editing = !!medicationId;

  const [name, setName] = useState("");
  const [strength, setStrength] = useState("");
  const [form, setForm] = useState<string | null>("Tablet");
  const [times, setTimes] = useState<string[]>(["08:00"]);
  const [days, setDays] = useState<number[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [track, setTrack] = useState(true);
  const [left, setLeft] = useState(30);
  const [refill, setRefill] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [timeSheet, setTimeSheet] = useState<{ index: number | null } | null>(null);
  const [refillSheet, setRefillSheet] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; times?: string; form?: string }>({});
  const [loaded, setLoaded] = useState(!editing);

  useEffect(() => {
    if (existing && !loaded) {
      setName(existing.name);
      setStrength(existing.strength ?? "");
      setForm(existing.form);
      setTimes([...existing.timesOfDay].sort());
      setDays(existing.daysOfWeek);
      setQuantity(existing.quantity);
      setTrack(!!existing.refill);
      setLeft(existing.refill?.pillsRemaining ?? 30);
      setRefill(existing.refill?.refillByDate?.slice(0, 10) ?? null);
      setNotes(existing.instructions ?? "");
      setLoaded(true);
    }
  }, [existing, loaded]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["medications", memberId] });
    qc.invalidateQueries({ queryKey: ["overview"] });
    qc.invalidateQueries({ queryKey: ["doses"] });
  };

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: name.trim(),
        strength: strength.trim() || (editing ? null : undefined),
        form: form ?? (editing ? null : undefined),
        instructions: notes.trim() || (editing ? null : undefined),
        timesOfDay: times,
        daysOfWeek: days,
        quantity,
        ...(track
          ? {
              // Re-sending an unchanged count would re-arm the low-supply reminder.
              ...(existing?.refill?.pillsRemaining === left ? {} : { pillsRemaining: left }),
              refillByDate: refill ?? (editing ? null : undefined),
            }
          : {}),
      };
      return editing ? api.patch(`/medications/${medicationId}`, body) : api.post(`/members/${memberId}/medications`, body);
    },
    onSuccess: () => {
      invalidate();
      router.back();
    },
  });

  const stop = useMutation({
    mutationFn: () => api.del(`/medications/${medicationId}`),
    onSuccess: () => {
      invalidate();
      router.back();
    },
  });

  const submit = () => {
    const e: typeof errors = {};
    if (!name.trim()) e.name = "Write the medicine's name as it appears on the strip.";
    if (times.length === 0) e.times = "Choose at least one time of day.";
    setErrors(e);
    if (!Object.keys(e).length) save.mutate();
  };

  const toggleTime = (time: string) => {
    setErrors((x) => ({ ...x, times: undefined }));
    setTimes((cur) => (cur.includes(time) ? cur.filter((x) => x !== time) : [...cur, time].sort()));
  };
  const custom = times.filter((x) => !PRESETS.some((p) => p.time === x));
  const first = member?.name.split(" ")[0];
  const perDay = times.length * quantity;
  const lasts = track && perDay ? Math.floor(left / perDay) : null;

  if (editing && !loaded)
    return (
      <Screen>
        <TopBar title="Edit medicine" onBack={() => router.back()} />
        {meds.isError ? <InlineError text="Could not load this medicine." /> : <SkeletonRows rows={4} />}
      </Screen>
    );

  return (
    <Screen
      footer={<Button label={editing ? "Save changes" : `Add to ${first ? `${first}'s` : "the"} calendar`} icon="check" onPress={submit} loading={save.isPending} />}
    >
      <TopBar title={editing ? "Edit medicine" : first ? `New medicine for ${first}` : "New medicine"} onBack={() => router.back()} />

      <Field
        label="Medicine name"
        value={name}
        onChangeText={(v) => {
          setName(v);
          if (errors.name) setErrors((x) => ({ ...x, name: undefined }));
        }}
        placeholder="As printed on the strip"
        autoCapitalize="words"
        error={errors.name}
      />
      <Field label="Strength" value={strength} onChangeText={setStrength} placeholder="e.g. 500 mg" hint="Optional" />

      <T v="caption" muted style={{ marginTop: space(6) }}>Form</T>
      <ChipRow>
        {FORMS.map((f) => (
          <Chip key={f} label={f} selected={form === f} onPress={() => setForm(form === f ? null : f)} />
        ))}
      </ChipRow>

      <T v="caption" muted style={{ marginTop: space(6) }}>When</T>
      <ChipRow>
        {PRESETS.map((p) => (
          <Chip key={p.time} label={`${p.label}  ${hhmmLabel(p.time)}`} selected={times.includes(p.time)} onPress={() => toggleTime(p.time)} />
        ))}
        {custom.map((c) => (
          <Chip key={c} label={hhmmLabel(c)} selected onPress={() => setTimeSheet({ index: times.indexOf(c) })} />
        ))}
        <Chip label="Other time" icon="clock" onPress={() => setTimeSheet({ index: null })} />
      </ChipRow>
      <InlineError text={errors.times} />

      <T v="caption" muted style={{ marginTop: space(6) }}>Which days</T>
      <WeekdayPicker value={days} onChange={setDays} />

      <Stepper label={`${form === "Syrup" ? "Doses" : form === "Drops" ? "Drops" : "Tablets"} each time`} value={quantity} onChange={setQuantity} min={1} max={20} />

      <View style={{ marginTop: space(6), borderTopWidth: 1, borderColor: t.ink }}>
        <Toggle label="Track how many are left" detail="We count down with each dose taken and warn before they run out." value={track} onChange={setTrack} />
      </View>
      {track ? (
        <>
          <Stepper label="Left at home now" value={left} onChange={setLeft} min={0} max={999} unit={lasts != null ? `about ${lasts} days` : undefined} />
          <PickerField
            label="Refill by (optional)"
            value={refill ? longDate(refill) : undefined}
            placeholder="Choose a date"
            icon="today"
            onPress={() => setRefillSheet(true)}
          />
          {refill ? <Button label="Clear refill date" variant="quiet" full={false} onPress={() => setRefill(null)} /> : null}
        </>
      ) : null}

      <T v="caption" muted style={{ marginTop: space(6) }}>How to take it</T>
      <ChipRow>
        {NOTES.map((n) => (
          <Chip key={n} label={n} selected={notes === n} onPress={() => setNotes(notes === n ? "" : n)} />
        ))}
      </ChipRow>
      <Field label="Note for whoever gives it" value={notes} onChangeText={setNotes} placeholder="Half a tablet if dizzy" />

      <InlineError text={save.error ? (save.error instanceof ApiError ? save.error.message : "Could not save. Check your connection and try again.") : undefined} />

      {editing ? (
        <View style={{ marginTop: space(8) }}>
          <Button label="Stop this medicine" variant="danger" icon="trash" onPress={() => setConfirmStop(true)} />
        </View>
      ) : null}

      <TimeSheet
        visible={!!timeSheet}
        value={timeSheet?.index != null ? times[timeSheet.index] : "07:30"}
        title={timeSheet?.index != null ? "Change time" : "Add a time"}
        onClose={() => setTimeSheet(null)}
        onChange={(v) => {
          setTimes((cur) => {
            const next = timeSheet?.index != null ? cur.filter((_, i) => i !== timeSheet.index) : cur;
            return Array.from(new Set([...next, v])).sort();
          });
          setErrors((x) => ({ ...x, times: undefined }));
          setTimeSheet(null);
        }}
      />
      <CalendarSheet
        visible={refillSheet}
        title="Refill by"
        value={refill ?? addDays(todayDay(), 14)}
        min={todayDay()}
        onClose={() => setRefillSheet(false)}
        onChange={(d) => {
          setRefill(d);
          setRefillSheet(false);
        }}
      />
      <Sheet visible={confirmStop} onClose={() => setConfirmStop(false)} title="Stop medicine">
        <T v="strong" style={{ marginTop: space(4) }}>{`Stop ${name || "this medicine"}?`}</T>
        <T muted style={{ marginTop: space(2) }}>Future doses come off the calendar. Doses already taken stay in the history.</T>
        <InlineError text={stop.error ? "Could not stop it. Try again." : undefined} />
        <Button label="Stop medicine" variant="danger" loading={stop.isPending} onPress={() => stop.mutate()} />
        <Button label="Keep it" variant="secondary" onPress={() => setConfirmStop(false)} />
      </Sheet>
    </Screen>
  );
}
