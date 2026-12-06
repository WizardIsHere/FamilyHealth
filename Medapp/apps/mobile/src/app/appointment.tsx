import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { ApiError } from "../api/client";
import { useAppointments, useDeleteAppointment, useMember, useSaveAppointment } from "../api/hooks";
import { space } from "../theme/tokens";
import { addDays, hhmmLabel, longDate, parseDay, todayDay, toDay } from "../lib/dates";
import { hhmmOf } from "../lib/doseTime";
import { CalendarSheet, TimeSheet } from "../components/calendar";
import { Screen, TopBar, T, Field, PickerField, Button, InlineError, Sheet, SkeletonRows, Chip, ChipRow } from "../ui";

const PURPOSES = ["Check-up", "Follow-up", "Blood test", "Eye check", "Dentist"];

export default function AppointmentForm() {
  const { memberId, appointmentId } = useLocalSearchParams<{ memberId: string; appointmentId?: string }>();
  const { member } = useMember(memberId);
  const list = useAppointments(memberId);
  const existing = appointmentId ? list.data?.find((a) => a.id === appointmentId) : undefined;
  const editing = !!appointmentId;
  const first = member?.name.split(" ")[0];

  const [doctor, setDoctor] = useState("");
  const [purpose, setPurpose] = useState("");
  const [place, setPlace] = useState("");
  const [day, setDay] = useState<string | null>(null);
  const [time, setTime] = useState("10:00");
  const [notes, setNotes] = useState("");
  const [sheet, setSheet] = useState<"day" | "time" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errors, setErrors] = useState<{ doctor?: string; day?: string }>({});
  const [loaded, setLoaded] = useState(!editing);
  const save = useSaveAppointment(memberId, appointmentId);
  const del = useDeleteAppointment(memberId);

  useEffect(() => {
    if (existing && !loaded) {
      setDoctor(existing.doctor);
      setPurpose(existing.purpose ?? "");
      setPlace(existing.place ?? "");
      setDay(toDay(new Date(existing.startsAt)));
      setTime(hhmmOf(existing.startsAt));
      setNotes(existing.notes ?? "");
      setLoaded(true);
    }
  }, [existing, loaded]);

  const done = () => (router.canGoBack() ? router.back() : router.replace({ pathname: "/member/[memberId]", params: { memberId } }));
  const past = day !== null && day < todayDay();
  const submit = () => {
    const e: typeof errors = {};
    if (!doctor.trim()) e.doctor = "Write who it's with: the doctor, clinic or lab.";
    if (!day) e.day = "Choose the day.";
    setErrors(e);
    if (Object.keys(e).length) return;
    const at = parseDay(day!);
    const [h, m] = time.split(":").map(Number);
    at.setHours(h, m, 0, 0);
    const clear = editing ? null : undefined; // an emptied field clears it when editing
    save.mutate(
      {
        doctor: doctor.trim(),
        purpose: purpose.trim() || clear,
        place: place.trim() || clear,
        notes: notes.trim() || clear,
        startsAt: at.toISOString(),
      },
      { onSuccess: done }
    );
  };

  if (editing && !loaded)
    return (
      <Screen>
        <TopBar title="Appointment" onBack={() => router.back()} />
        {list.isError ? <InlineError text="Could not load this appointment." /> : list.data && !existing ? <InlineError text="This appointment was deleted." /> : <SkeletonRows rows={4} />}
      </Screen>
    );

  return (
    <Screen footer={<Button label={editing ? "Save changes" : "Add to the calendar"} icon="check" onPress={submit} loading={save.isPending} />}>
      <TopBar title={editing ? "Appointment" : first ? `New appointment for ${first}` : "New appointment"} onBack={() => router.back()} />

      <Field
        label="Who with"
        value={doctor}
        onChangeText={(v) => {
          setDoctor(v);
          if (errors.doctor) setErrors((x) => ({ ...x, doctor: undefined }));
        }}
        placeholder="Dr. Rao, or the clinic or lab"
        autoCapitalize="words"
        maxLength={100}
        error={errors.doctor}
      />

      <PickerField
        label="Day"
        value={day ? longDate(day) : undefined}
        placeholder="Choose a day"
        icon="today"
        onPress={() => setSheet("day")}
        error={errors.day}
      />
      <PickerField label="Time" value={hhmmLabel(time)} placeholder="Choose a time" icon="clock" onPress={() => setSheet("time")} />
      {past ? <T v="small" muted style={{ marginTop: space(2) }}>A past day: this keeps a record of the visit.</T> : null}

      <T v="caption" muted style={{ marginTop: space(6) }}>What for</T>
      <ChipRow>
        {PURPOSES.map((p) => (
          <Chip key={p} label={p} selected={purpose === p} onPress={() => setPurpose(purpose === p ? "" : p)} />
        ))}
      </ChipRow>
      <Field label="Or in your words (optional)" value={PURPOSES.includes(purpose) ? "" : purpose} onChangeText={setPurpose} placeholder="Blood pressure review" maxLength={120} />

      <Field label="Where (optional)" value={place} onChangeText={setPlace} placeholder="Clinic name and area" maxLength={160} />
      <Field
        label={past ? "What the doctor said (optional)" : "Notes (optional)"}
        value={notes}
        onChangeText={setNotes}
        placeholder={past ? "Changes to medicines, next tests, when to come back" : "Questions to ask, reports to take"}
        multiline
        maxLength={1000}
      />

      <InlineError text={save.error ? (save.error instanceof ApiError ? save.error.message : "Could not save. Check your connection and try again.") : undefined} />

      {editing ? (
        <Button label="Delete this appointment" variant="danger" icon="trash" onPress={() => setConfirmDelete(true)} />
      ) : null}

      <CalendarSheet
        visible={sheet === "day"}
        title="Appointment day"
        value={day ?? addDays(todayDay(), 1)}
        onClose={() => setSheet(null)}
        onChange={(d) => {
          setDay(d);
          setErrors((x) => ({ ...x, day: undefined }));
          setSheet(null);
        }}
      />
      <TimeSheet
        visible={sheet === "time"}
        title="Appointment time"
        value={time}
        onClose={() => setSheet(null)}
        onChange={(v) => {
          setTime(v);
          setSheet(null);
        }}
      />
      <Sheet visible={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete appointment">
        <T v="strong" style={{ marginTop: space(4) }}>{`Delete the appointment with ${doctor || "this doctor"}?`}</T>
        <T muted style={{ marginTop: space(2) }}>It comes off the calendar, along with its notes.</T>
        <InlineError text={del.error ? "Could not delete it. Try again." : undefined} />
        <Button label="Delete it" variant="danger" loading={del.isPending} onPress={() => del.mutate(appointmentId!, { onSuccess: done })} />
        <Button label="Keep it" variant="secondary" onPress={() => setConfirmDelete(false)} />
      </Sheet>
    </Screen>
  );
}
