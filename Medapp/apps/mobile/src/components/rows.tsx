import { useState } from "react";
import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { router } from "expo-router";
import type { AlertDto, DoseDto, LabReportDto, MedicationDto, Severity } from "@familyhealth/shared";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { clock, dayParts, hhmmLabel, MONTHS_SHORT, WEEKDAYS_SHORT } from "../lib/dates";
import { Icon, type IconName } from "./Icon";
import { T, StatusWord, PenRing, TakeButton, Sheet, Button, ArtDisc, type DoseState } from "../ui";
import { MemberAvatar, useHue } from "./MemberAvatar";
import { Art, formArt } from "./Art";
import { useDoseAction } from "../api/hooks";
import { amountText } from "../lib/doseWords";

const DUE_WINDOW_MS = 60 * 60 * 1000;

export function doseState(dose: DoseDto, now = Date.now()): DoseState {
  if (dose.planned) return "PLANNED";
  if (dose.status !== "PENDING") return dose.status;
  return new Date(dose.dueAt).getTime() - now <= DUE_WINDOW_MS ? "PENDING" : "UPCOMING";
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
  const detail = extras.length ? extras.join(", ") : dose.takenAt ? `taken at ${clock(dose.takenAt).time} ${clock(dose.takenAt).meridiem}` : null;

  return (
    <>
      {/* The row opens the dose sheet; Take sits beside it, not inside it, so it stays its own button. */}
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: 60 * Math.min(fontScale, 1.3), borderBottomWidth: 1, borderColor: t.rule }}>
        <Pressable
          onPress={() => setOpen(true)}
          disabled={dose.planned}
          accessibilityRole="button"
          accessibilityLabel={`${time} ${meridiem}, ${name}${who ? ` for ${who}` : ""}, ${state.toLowerCase()}`}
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
              <T v="small" muted numberOfLines={1}>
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

      <Sheet visible={open} onClose={() => setOpen(false)} title={who ? `${who}'s dose` : "Dose"}>
        <View style={{ marginTop: space(4) }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space(3) }}>
            <Art name={formArt(dose.form)} size={52} />
            <View style={{ flex: 1 }}>
              <T v="caption" muted>{`${time} ${meridiem}`}</T>
              <T v="title" color={t.blue} style={{ marginTop: space(1) }}>{name}</T>
            </View>
          </View>
          <View style={{ marginTop: space(3) }}>
            <StatusWord state={state} />
          </View>
          {state === "MISSED" ? (
            <T v="small" muted style={{ marginTop: space(3) }}>
              This dose was not marked within an hour. If it was taken late, mark it taken so the refill count stays right.
            </T>
          ) : null}
        </View>
        {dose.status !== "TAKEN" && !dose.planned ? (
          <Button
            label={state === "MISSED" ? "Mark taken late" : "Mark as taken"}
            icon="check"
            loading={busy && act.variables?.action === "take"}
            onPress={() => act.mutate({ id: dose.id, action: "take" }, { onSuccess: () => setOpen(false) })}
          />
        ) : null}
        {dose.status === "PENDING" || dose.status === "MISSED" ? (
          <Button
            label="Skip this dose"
            variant="secondary"
            icon="skip"
            loading={busy && act.variables?.action === "skip"}
            onPress={() => act.mutate({ id: dose.id, action: "skip" }, { onSuccess: () => setOpen(false) })}
          />
        ) : null}
        {memberId ? (
          <Button
            label={who ? `Open ${who}'s medicines` : "Open medicines"}
            variant="quiet"
            onPress={() => {
              setOpen(false);
              router.push({ pathname: "/member/[memberId]", params: { memberId } });
            }}
          />
        ) : null}
      </Sheet>
    </>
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
