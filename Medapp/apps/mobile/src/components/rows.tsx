import { useState } from "react";
import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import type { AlertDto, DoseDto, LabReportDto, MedicationDto, Severity } from "@familyhealth/shared";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { clock, dayParts, hhmmLabel, MONTHS_SHORT, WEEKDAYS_SHORT } from "../lib/dates";
import { Icon, type IconName } from "./Icon";
import { T, StatusWord, PenRing, TakeButton, Sheet, Button, ArtDisc, Field, InlineError, type DoseState } from "../ui";
import { MemberAvatar, useHue } from "./MemberAvatar";
import { Art, formArt } from "./Art";
import { useDoseAction, useUpdateDose } from "../api/hooks";
import { TimeSheet } from "./calendar";
import { hhmmOf, takenAtFor } from "../lib/doseTime";
import { amountText } from "../lib/doseWords";

const DUE_WINDOW_MS = 60 * 60 * 1000;

export function doseState(dose: DoseDto, now = Date.now()): DoseState {
  if (dose.planned) return "PLANNED";
  if (dose.status !== "PENDING") return dose.status;
  return new Date(dose.dueAt).getTime() - now <= DUE_WINDOW_MS ? "PENDING" : "UPCOMING";
}

/** "taken at 8:10 AM by Priya", "skipped by Priya", or null for a dose not marked yet. */
export function markedLine(dose: DoseDto): string | null {
  const by = dose.markedBy ? ` by ${dose.markedBy}` : "";
  if (dose.status === "TAKEN" && dose.takenAt) {
    const c = clock(dose.takenAt);
    return `taken at ${c.time} ${c.meridiem}${by}`;
  }
  if (dose.status === "SKIPPED") return `skipped${by}`;
  return null;
}

/** One calendar entry: time column, who (or the medicine's picture), the medicine in blue ink, and its state. */
export function DoseRow({ dose, who, memberId }: { dose: DoseDto; who?: string; memberId?: string }) {
  const { t, font, fontScale, isMember } = useTheme();
  const hue = useHue(memberId);
  const act = useDoseAction();
  const [open, setOpen] = useState(false);
  const state = doseState(dose);
  const { time, meridiem } = clock(dose.dueAt);
  const busy = act.isPending && act.variables?.id === dose.id;
  const name = `${dose.medicationName}${dose.strength ? ` ${dose.strength}` : ""}`;
  const extras = [state === "PENDING" ? "due now" : null, dose.quantity && dose.quantity > 1 ? amountText(dose.quantity, dose.form) : null].filter(Boolean);
  const marked = markedLine(dose);
  const base = marked ?? (extras.length ? extras.join(", ") : null);
  const detail = base && dose.note ? `${base}, \u201c${dose.note}\u201d` : base ?? (dose.note ? `\u201c${dose.note}\u201d` : null);

  return (
    <>
      {/* The row opens the dose sheet; Take sits beside it, not inside it, so it stays its own button. */}
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 60 * Math.min(fontScale, 1.3), borderBottomWidth: 1, borderColor: t.rule }}>
        <Pressable
          onPress={() => setOpen(true)}
          disabled={dose.planned}
          accessibilityRole="button"
          accessibilityLabel={[`${time} ${meridiem}, ${name}${who ? ` for ${who}` : ""}, ${state.toLowerCase()}`, marked, dose.note ? `note: ${dose.note}` : null].filter(Boolean).join(", ")}
          style={({ pressed }) => ({ flex: 1, alignSelf: "stretch", flexDirection: "row", alignItems: "center", opacity: pressed ? 0.6 : 1 })}
        >
          <View style={{ width: 64 * Math.min(fontScale, 1.3), alignSelf: "stretch", flexDirection: "row", alignItems: "center", borderRightWidth: 1, borderColor: t.rule }}>
            <Text style={{ fontFamily: font.cSemibold, fontSize: 17 * fontScale, color: t.ink, fontVariant: ["tabular-nums"] }}>{time}</Text>
            <Text style={{ fontFamily: font.cMedium, fontSize: 12 * fontScale, color: t.inkMuted, marginLeft: 3 }}>{meridiem}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space(3), flex: 1, paddingLeft: space(3), paddingVertical: space(2) }}>
            {who && memberId ? (
              <MemberAvatar memberId={memberId} size={38} />
            ) : isMember ? null : (
              <ArtDisc name={formArt(dose.form)} tint={state === "TAKEN" ? t.greenTint : t.paperSunk} size={38} />
            )}
            <View style={{ flex: 1 }}>
              <T v="entry" numberOfLines={2} color={state === "SKIPPED" ? t.inkMuted : undefined} style={state === "SKIPPED" ? { textDecorationLine: "line-through" } : null}>
                {name}
              </T>
              <T v="small" muted numberOfLines={2}>
                {who ? <Text style={{ color: hue.ink, fontFamily: font.semibold }}>{who}</Text> : null}
                {who && detail ? ", " : null}
                {detail ? (who ? detail : detail.charAt(0).toUpperCase() + detail.slice(1)) : who ? null : " "}
              </T>
            </View>
          </View>
        </Pressable>
        <View style={{ paddingLeft: space(2) }}>
          {state === "PENDING" ? (
            <TakeButton loading={busy} onPress={() => act.mutate({ id: dose.id, action: "take" })} />
          ) : state === "MISSED" ? (
            <PenRing>
              <StatusWord state="MISSED" bare />
            </PenRing>
          ) : (
            <StatusWord state={state} />
          )}
        </View>
      </View>

      {open ? <DoseSheet dose={dose} who={who} memberId={memberId} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/**
 * Everything about one dose: mark it taken now or at the time it really was, skip it,
 * leave a note for the rest of the family, or correct a dose already marked.
 */
function DoseSheet({ dose, who, memberId, onClose }: { dose: DoseDto; who?: string; memberId?: string; onClose: () => void }) {
  const { t } = useTheme();
  const act = useDoseAction();
  const update = useUpdateDose();
  const [note, setNote] = useState(dose.note ?? "");
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string>();
  const state = doseState(dose);
  const { time, meridiem } = clock(dose.dueAt);
  const name = `${dose.medicationName}${dose.strength ? ` ${dose.strength}` : ""}`;
  const marked = markedLine(dose);
  const isMarked = dose.status === "TAKEN" || dose.status === "SKIPPED";
  const canTake = !dose.planned && dose.status !== "TAKEN";
  const cleanNote = note.trim();
  const noteChanged = cleanNote !== (dose.note ?? "");
  const fail = (e: Error) => setError(e.message);

  const take = (takenAt?: string) => {
    setError(undefined);
    act.mutate({ id: dose.id, action: "take", takenAt, note: cleanNote || undefined }, { onSuccess: onClose, onError: fail });
  };
  const pickTime = (hhmm: string) => {
    setPicking(false);
    // Always counted from the due time, so a 9 PM dose can be moved to 12:15 AM and back.
    const at = takenAtFor(dose.dueAt, hhmm);
    if (!at) return setError("That time hasn't come yet. Pick a time that has passed.");
    if (dose.status === "TAKEN") {
      setError(undefined);
      update.mutate({ id: dose.id, takenAt: at.toISOString() }, { onSuccess: onClose, onError: fail });
    } else take(at.toISOString());
  };

  return (
    <Sheet visible onClose={onClose} title={who ? `${who}'s dose` : "Dose"}>
      <View style={{ marginTop: space(4) }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space(3) }}>
          <Art name={formArt(dose.form)} size={52} />
          <View style={{ flex: 1 }}>
            <T v="caption" muted>{`${time} ${meridiem}`}</T>
            <T v="title" color={t.blue} style={{ marginTop: space(1) }}>{name}</T>
          </View>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space(2), marginTop: space(3) }}>
          <StatusWord state={state} />
          {marked ? <T v="small" muted style={{ flex: 1 }}>{marked.charAt(0).toUpperCase() + marked.slice(1)}</T> : null}
        </View>
        {state === "MISSED" ? (
          <T v="small" muted style={{ marginTop: space(3) }}>
            This dose was not marked within an hour. If it was taken late, mark the time it was taken so the refill count stays right.
          </T>
        ) : null}
      </View>

      {!dose.planned ? (
        <Field
          label="Note for the family"
          value={note}
          onChangeText={setNote}
          placeholder="For example: gave it after lunch"
          maxLength={200}
          hint={isMarked ? undefined : "Saved with the dose when you mark it."}
        />
      ) : null}
      <InlineError text={error} />

      {canTake ? (
        <Button
          label={state === "MISSED" ? "Mark taken late" : "Mark as taken now"}
          icon="check"
          loading={act.isPending && act.variables?.action === "take" && !act.variables.takenAt}
          onPress={() => take()}
        />
      ) : null}
      {canTake && (state === "PENDING" || state === "MISSED") ? (
        <Button label="Taken at another time" variant="secondary" icon="clock" loading={act.isPending && !!act.variables?.takenAt} onPress={() => setPicking(true)} />
      ) : null}
      {dose.status === "TAKEN" ? (
        <Button label="Change the time taken" variant="secondary" icon="clock" loading={update.isPending && !!update.variables?.takenAt} onPress={() => setPicking(true)} />
      ) : null}
      {isMarked && noteChanged ? (
        <Button
          label={cleanNote ? "Save note" : "Remove note"}
          variant="secondary"
          icon="note"
          loading={update.isPending && update.variables?.note !== undefined}
          onPress={() => {
            setError(undefined);
            update.mutate({ id: dose.id, note: cleanNote || null }, { onSuccess: onClose, onError: fail });
          }}
        />
      ) : null}
      {dose.status === "PENDING" || dose.status === "MISSED" ? (
        <Button
          label="Skip this dose"
          variant="secondary"
          icon="skip"
          loading={act.isPending && act.variables?.action === "skip"}
          onPress={() => {
            setError(undefined);
            act.mutate({ id: dose.id, action: "skip", note: cleanNote || undefined }, { onSuccess: onClose, onError: fail });
          }}
        />
      ) : null}
      {memberId ? (
        <Button
          label={who ? `Open ${who}'s medicines` : "Open medicines"}
          variant="quiet"
          onPress={() => {
            onClose();
            router.push({ pathname: "/member/[memberId]", params: { memberId } });
          }}
        />
      ) : null}

      <TimeSheet
        visible={picking}
        title={dose.status === "TAKEN" ? "When was it taken?" : "Taken at"}
        value={hhmmOf(dose.status === "TAKEN" && dose.takenAt ? dose.takenAt : dose.dueAt)}
        onChange={pickTime}
        onClose={() => setPicking(false)}
      />
    </Sheet>
  );
}

/** "Needs attention" row: the person's portrait with an urgent or attention badge, lead, detail, chevron. */
export function AlertRow({ alert, onPress }: { alert: AlertDto; onPress: () => void }) {
  const { t } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${alert.severity === "red" ? "Urgent" : "Attention"}: ${alert.title}, ${alert.detail}`}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space(3), minHeight: 56, paddingVertical: space(2.5), borderBottomWidth: 1, borderColor: t.rule, opacity: pressed ? 0.6 : 1 })}
    >
      <MemberAvatar memberId={alert.memberId} size={44} badge={alert.severity === "red" ? "urgent" : "attention"} />
      <View style={{ flex: 1 }}>
        <T v="strong">{alert.title}</T>
        <T v="small" muted>{alert.detail}</T>
      </View>
      <Icon name="chevronRight" size={18} color={t.inkMuted} />
    </Pressable>
  );
}

export function SeverityLine({ status, taken, total }: { status: Severity; taken?: number; total?: number }) {
  const { t } = useTheme();
  const map: Record<Severity, { icon: IconName; color: string; label: string }> = {
    red: { icon: "urgent", color: t.red, label: "Needs attention" },
    amber: { icon: "attention", color: t.saffron, label: "Check in" },
    green: { icon: "check", color: t.green, label: "On track" },
  };
  const m = map[status];
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
      <Icon name={m.icon} size={15} color={m.color} strokeWidth={2.4} />
      <T v="small" color={status === "red" ? t.red : status === "green" ? t.green : t.ink} style={{ fontWeight: "600" }}>{m.label}</T>
      {total ? <T v="small" muted>{`  ${taken}/${total} doses today`}</T> : null}
    </View>
  );
}

export function scheduleLine(m: Pick<MedicationDto, "timesOfDay" | "daysOfWeek" | "quantity">) {
  const times = m.timesOfDay.map(hhmmLabel).join(", ");
  const days = m.daysOfWeek.length === 0 || m.daysOfWeek.length === 7 ? "every day" : m.daysOfWeek.map((d) => WEEKDAYS_SHORT[d]).join(", ");
  const qty = m.quantity > 1 ? `${m.quantity} at a time, ` : "";
  return `${qty}${times}, ${days}`;
}

export function flagCounts(r: LabReportDto) {
  const critical = r.results.filter((x) => x.flag === "CRITICAL").length;
  const outside = r.results.filter((x) => x.flag === "HIGH" || x.flag === "LOW").length;
  return { critical, outside, total: r.results.length };
}

/** A report as a calendar entry: the date block on the left, findings on the right. */
export function ReportRow({ report, who, memberId }: { report: LabReportDto; who?: string; memberId?: string }) {
  const { t, font } = useTheme();
  const date = (report.reportDate ?? report.createdAt).slice(0, 10);
  const { d, m, y } = dayParts(date);
  const { critical, outside, total } = flagCounts(report);
  const busy = report.status === "UPLOADED" || report.status === "PROCESSING";

  const line = busy
    ? "Reading the report"
    : report.status === "FAILED"
      ? "Could not read this photo"
      : critical
        ? `${critical} critical${outside ? `, ${outside} outside range` : ""}`
        : outside
          ? `${outside} of ${total} outside range`
          : `All ${total} values in range`;

  return (
    <Pressable
      onPress={() => router.push({ pathname: "/report", params: { reportId: report.id } })}
      accessibilityRole="button"
      accessibilityLabel={`Report from ${d} ${MONTHS_SHORT[m]} ${y}${who ? ` for ${who}` : ""}: ${line}`}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 76, borderBottomWidth: 1, borderColor: t.rule, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ width: 64, alignSelf: "stretch", justifyContent: "center", borderRightWidth: 1, borderColor: t.rule }}>
        <Text style={{ fontFamily: font.cBold, fontSize: 30, lineHeight: 32, color: t.ink, fontVariant: ["tabular-nums"] }}>{d}</Text>
        <Text style={{ fontFamily: font.cSemibold, fontSize: 11, letterSpacing: 1.3, color: t.red, textTransform: "uppercase" }}>{`${MONTHS_SHORT[m]} ${String(y).slice(2)}`}</Text>
      </View>
      {memberId ? <View style={{ paddingLeft: space(3) }}><MemberAvatar memberId={memberId} size={36} /></View> : null}
      <View style={{ flex: 1, paddingHorizontal: space(3), paddingVertical: space(3) }}>
        <T v="strong">{who ? `${who}'s lab report` : "Lab report"}</T>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 }}>
          {busy ? (
            <ActivityIndicator size="small" color={t.blue} />
          ) : report.status === "FAILED" ? (
            <Icon name="urgent" size={15} color={t.red} />
          ) : critical ? (
            <Icon name="urgent" size={15} color={t.red} />
          ) : outside ? (
            <Icon name="attention" size={15} color={t.saffron} />
          ) : (
            <Icon name="check" size={15} color={t.green} strokeWidth={2.4} />
          )}
          <T v="small" color={critical || report.status === "FAILED" ? t.red : !busy && !outside ? t.green : t.inkMuted}>{line}</T>
        </View>
      </View>
      <Icon name="chevronRight" size={18} color={t.inkMuted} />
    </Pressable>
  );
}
