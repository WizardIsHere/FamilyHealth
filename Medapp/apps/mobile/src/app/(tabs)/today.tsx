import { useMemo, useState } from "react";
import { View, Text, RefreshControl } from "react-native";
import { router } from "expo-router";
import type { AlertDto, OverviewDoseDto, OverviewDto } from "@familyhealth/shared";
import { useOverview } from "../../api/hooks";
import { useTheme } from "../../theme/useTheme";
import { space } from "../../theme/tokens";
import { todayDay, slotOf, relativeDay, addDays, type Slot } from "../../lib/dates";
import { DateHeader, DateStrip, SlotHead, type TallyMark } from "../../components/calendar";
import { DoseRow, AlertRow, doseState } from "../../components/rows";
import { AppointmentRow, openAppointment } from "../../components/appointments";
import { GettingStarted } from "../../components/GettingStarted";
import { Art } from "../../components/Art";
import { useHue } from "../../components/MemberAvatar";
import { Screen, SectionHead, T, Button, EmptyState, SkeletonRows, ErrorRetry, Row, Notice, ArtDisc } from "../../ui";
import { daySummary } from "../../lib/summary";
import { shareText } from "../../lib/share";

const SLOTS: Slot[] = ["Morning", "Afternoon", "Evening", "Night"];

function slotMeta(doses: OverviewDoseDto[]): string {
  const states = doses.map((d) => doseState(d));
  if (states.every((s) => s === "PLANNED")) return `${doses.length} planned`;
  const due = states.filter((s) => s === "PENDING").length;
  if (due) return `${due} due now`;
  const upcoming = states.filter((s) => s === "UPCOMING").length;
  if (upcoming === doses.length) return `${upcoming} later today`;
  const taken = states.filter((s) => s === "TAKEN").length;
  return `${taken} of ${doses.length} taken`;
}

function openAlert(a: AlertDto) {
  switch (a.kind) {
    case "REFILL_LOW":
      return router.push({ pathname: "/medication", params: { memberId: a.memberId, medicationId: a.targetId } });
    case "VACCINE_DUE":
    case "VACCINE_OVERDUE":
      return router.push({ pathname: "/vaccinations", params: { memberId: a.memberId } });
    case "LAB_FLAG":
      return router.push({ pathname: "/report", params: { reportId: a.targetId } });
    case "READING":
      return router.push({ pathname: "/readings", params: { memberId: a.memberId, kind: a.targetId } });
    default:
      return router.push({ pathname: "/member/[memberId]", params: { memberId: a.memberId } });
  }
}

export default function Today() {
  const { t } = useTheme();
  const [day, setDay] = useState(todayDay());
  const overview = useOverview(day);
  const data = overview.data;
  const isToday = day === todayDay();

  const bySlot = useMemo(() => {
    const groups = new Map<Slot, OverviewDoseDto[]>();
    for (const d of data?.doses ?? []) {
      const s = slotOf(d.dueAt);
      groups.set(s, [...(groups.get(s) ?? []), d]);
    }
    return groups;
  }, [data?.doses]);

  const doses = data?.doses ?? [];
  const taken = doses.filter((d) => d.status === "TAKEN").length;
  const missedOnDay = doses.some((d) => d.status === "MISSED");
  const multipleMembers = (data?.members.length ?? 0) > 1;
  const lowStock = (data?.stock ?? []).filter((s) => s.daysLeft !== null).sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  const appointments = data?.appointments ?? [];
  const dayAppointments = appointments.filter((a) => a.date === day);
  const comingUp = isToday ? appointments.filter((a) => a.date > day && a.date <= addDays(day, 14)).slice(0, 3) : [];
  const apptDays = [...new Set(appointments.map((a) => a.date))];
  const canEditFor = (memberId: string) => data?.members.find((m) => m.id === memberId)?.role !== "MEMBER" && data?.members.find((m) => m.id === memberId)?.role !== "VIEWER";
  const marks: TallyMark[] = [...doses]
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
    .map((d) => (d.status === "TAKEN" ? "taken" : d.status === "MISSED" ? "missed" : d.status === "SKIPPED" ? "skipped" : "open"));

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={overview.isRefetching} onRefresh={() => overview.refetch()} tintColor={t.ink} />}
    >
      <DateHeader day={day} tally={doses.length && day <= todayDay() ? { done: taken, total: doses.length, label: isToday ? "doses taken" : "taken", marks } : undefined} />
      <DateStrip value={day} onChange={setDay} marks={missedOnDay ? { [day]: "red" } : undefined} appointments={apptDays} />

      {overview.isPending ? (
        <View style={{ marginTop: space(6) }}>
          <SkeletonRows rows={5} />
        </View>
      ) : overview.isError ? (
        <ErrorRetry onRetry={() => overview.refetch()} />
      ) : data && data.members.length === 0 ? (
        <FirstRun />
      ) : data ? (
        <>
          {isToday ? <GettingStarted data={data} /> : null}

          {isToday && data.alerts.length > 0 ? (
            <View>
              <SectionHead title="Needs attention" count={data.alerts.length} />
              {data.alerts.map((a) => (
                <AlertRow key={a.id} alert={a} onPress={() => openAlert(a)} />
              ))}
            </View>
          ) : isToday ? (
            <Notice tone="success" art="party_popper" title="Everyone is on track" text="Nothing needs attention today." />
          ) : null}

          {dayAppointments.length > 0 ? (
            <View>
              <SectionHead title="Appointments" meta={`${dayAppointments.length}`} />
              {dayAppointments.map((a) => (
                <AppointmentRow key={a.id} a={a} lead="time" who={multipleMembers} onPress={canEditFor(a.memberId) ? () => openAppointment(a) : undefined} />
              ))}
            </View>
          ) : null}

          {doses.length === 0 ? (
            <EmptyState
              title={`No medicines ${isToday ? "today" : `on ${relativeDay(day)}`}`}
              text="Add a medicine to someone's profile and their doses appear here, morning to night."
              art="pill"
              action={<Button label="Open Family" variant="secondary" icon="family" onPress={() => router.push("/family")} />}
            />
          ) : (
            SLOTS.filter((s) => bySlot.has(s)).map((s) => (
              <View key={s}>
                <SlotHead slot={s} meta={slotMeta(bySlot.get(s)!)} />
                {bySlot.get(s)!.map((d) => (
                  <DoseRow key={d.id} dose={d} who={multipleMembers ? d.memberName : undefined} memberId={d.memberId} />
                ))}
              </View>
            ))
          )}

          {doses.length > 0 && day <= todayDay() ? (
            <Button
              label={isToday ? "Share today's summary" : "Share this day's summary"}
              variant="secondary"
              icon="share"
              onPress={() => {
                shareText(daySummary(data)).catch(() => {});
              }}
            />
          ) : null}

          {comingUp.length > 0 ? (
            <View>
              <SectionHead title="Coming up" meta="next two weeks" />
              {comingUp.map((a) => (
                <AppointmentRow key={a.id} a={a} who={multipleMembers} onPress={canEditFor(a.memberId) ? () => openAppointment(a) : undefined} />
              ))}
            </View>
          ) : null}

          {isToday && lowStock.length > 0 ? (
            <View>
              <SectionHead title="Supplies" meta="left at home" />
              {lowStock.map((s) => (
                <SupplyRow key={s.medicationId} s={s} />
              ))}
            </View>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

function SupplyRow({ s }: { s: OverviewDto["stock"][number] }) {
  const { t, font } = useTheme();
  const hue = useHue(s.memberId);
  const low = (s.daysLeft ?? 99) <= 5;
  return (
    <Row
      onPress={() => router.push({ pathname: "/medication", params: { memberId: s.memberId, medicationId: s.medicationId } })}
      leading={<ArtDisc name="pill" tint={low ? t.saffronTint : t.paperSunk} />}
      title={<T v="entry">{`${s.name}${s.strength ? ` ${s.strength}` : ""}`}</T>}
      subtitle={
        <T v="small" muted style={{ marginTop: 2 }}>
          <Text style={{ color: hue.ink, fontFamily: font.semibold }}>{s.memberName}</Text>
          {`, ${s.pillsRemaining} left`}
        </T>
      }
      trailing={
        <View style={{ alignItems: "flex-end" }}>
          <T v="num" style={{ fontSize: 22 }} color={low ? t.red : t.ink}>{String(s.daysLeft)}</T>
          <T v="caption" color={low ? t.red : t.inkMuted}>{s.daysLeft === 1 ? "day" : "days"}</T>
        </View>
      }
      accessibilityLabel={`${s.name} for ${s.memberName}: ${s.pillsRemaining} left, about ${s.daysLeft} days`}
    />
  );
}

function FirstRun() {
  return (
    <View style={{ marginTop: space(6) }}>
      <Art name="house" size={72} style={{ marginBottom: space(3) }} />
      <T v="title">Start your family calendar</T>
      <T muted style={{ marginTop: space(2) }}>
        Add a parent or child, then their medicines. Each day fills in here: what is due, what was taken, and what needs a nudge.
      </T>
      <Button label="Add a family member" icon="userPlus" onPress={() => router.push("/family")} />
      <Button label="I have an invite code" variant="secondary" icon="key" onPress={() => router.push("/join")} />
    </View>
  );
}
