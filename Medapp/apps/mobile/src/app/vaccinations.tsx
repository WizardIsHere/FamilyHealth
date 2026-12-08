import { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { VaccinationDto } from "@familyhealth/shared";
import { api, ApiError } from "../api/client";
import { useVaccinations, useMember } from "../api/hooks";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { dayParts, MONTHS_SHORT, todayDay, diffDays, longDate } from "../lib/dates";
import { CalendarSheet } from "../components/calendar";
import { Icon } from "../components/Icon";
import { Screen, TopBar, SectionHead, T, EmptyState, SkeletonRows, ErrorRetry, InlineError, PenRing } from "../ui";

import { canChange } from "../lib/roles";

export default function Vaccinations() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const { t } = useTheme();
  const qc = useQueryClient();
  const { member, family } = useMember(memberId);
  const vax = useVaccinations(memberId);
  const [marking, setMarking] = useState<VaccinationDto | null>(null);
  const canEdit = canChange(family?.role);

  const markGiven = useMutation({
    mutationFn: ({ id, givenDate }: { id: string; givenDate: string }) => api.patch(`/vaccinations/${id}`, { givenDate }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["vaccinations", memberId] });
      qc.invalidateQueries({ queryKey: ["overview"] });
    },
  });

  const list = vax.data ?? [];
  const overdue = list.filter((v) => v.status === "UPCOMING" && v.overdue);
  const upcoming = list.filter((v) => v.status === "UPCOMING" && !v.overdue);
  const given = list.filter((v) => v.status === "GIVEN").sort((a, b) => (b.givenDate ?? "").localeCompare(a.givenDate ?? ""));
  const first = member?.name.split(" ")[0];

  const row = (v: VaccinationDto) => (
    <VaxRow key={v.id} v={v} canEdit={canEdit} onMark={() => setMarking(v)} busy={markGiven.isPending && markGiven.variables?.id === v.id} />
  );

  return (
    <Screen>
      <TopBar title={first ? `${first}'s vaccines` : "Vaccines"} />
      <T v="title" style={{ marginTop: space(1) }}>Vaccines</T>
      <T muted style={{ marginTop: space(1) }}>The national schedule for children, with due dates worked out from date of birth.</T>

      {vax.isPending ? (
        <SkeletonRows rows={5} />
      ) : vax.isError ? (
        <ErrorRetry onRetry={() => vax.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState title="No schedule" text="Vaccine schedules are created for children under 18 when they are added to the family." />
      ) : (
        <>
          {overdue.length ? (
            <View>
              <SectionHead title="Overdue" count={overdue.length} />
              {overdue.map(row)}
            </View>
          ) : null}
          {upcoming.length ? (
            <View>
              <SectionHead title="Coming up" meta={`${upcoming.length}`} />
              {upcoming.slice(0, 12).map(row)}
            </View>
          ) : null}
          {given.length ? (
            <View>
              <SectionHead title="Given" meta={`${given.length} of ${list.length}`} />
              {given.map(row)}
            </View>
          ) : null}
        </>
      )}
      <InlineError text={markGiven.error ? (markGiven.error instanceof ApiError ? markGiven.error.message : "Could not save. Try again.") : undefined} />

      <CalendarSheet
        visible={!!marking}
        title="When was it given?"
        value={todayDay()}
        max={todayDay()}
        onClose={() => setMarking(null)}
        onChange={(d) => {
          if (marking) markGiven.mutate({ id: marking.id, givenDate: d });
          setMarking(null);
        }}
      />
    </Screen>
  );
}

function VaxRow({ v, canEdit, onMark, busy }: { v: VaccinationDto; canEdit: boolean; onMark: () => void; busy: boolean }) {
  const { t, font } = useTheme();
  const date = (v.status === "GIVEN" ? v.givenDate ?? v.dueDate : v.dueDate).slice(0, 10);
  const { d, m, y } = dayParts(date);
  const days = diffDays(date, todayDay());
  const detail =
    v.status === "GIVEN"
      ? `Given ${longDate(date)}`
      : v.overdue
        ? `Was due ${longDate(date)}`
        : days === 0
          ? "Due today"
          : days < 31
            ? `Due in ${days} ${days === 1 ? "day" : "days"}`
            : `Due ${longDate(date)}`;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", minHeight: 68, borderBottomWidth: 1, borderColor: t.rule }}>
      <View style={{ width: 64, alignSelf: "stretch", justifyContent: "center", borderRightWidth: 1, borderColor: t.rule }}>
        <Text style={{ fontFamily: font.cBold, fontSize: 26, lineHeight: 28, color: v.overdue && v.status !== "GIVEN" ? t.red : v.status === "GIVEN" ? t.inkMuted : t.ink }}>{d}</Text>
        <Text style={{ fontFamily: font.cSemibold, fontSize: 11, letterSpacing: 1.2, color: v.status === "GIVEN" ? t.inkMuted : t.red, textTransform: "uppercase" }}>{`${MONTHS_SHORT[m]} ${String(y).slice(2)}`}</Text>
      </View>
      <View style={{ flex: 1, paddingHorizontal: space(3), paddingVertical: space(2.5) }}>
        <T v="entry" color={v.status === "GIVEN" ? t.inkMuted : undefined}>{v.vaccineName}</T>
        <T v="small" color={v.overdue && v.status !== "GIVEN" ? t.red : t.inkMuted}>{detail}</T>
      </View>
      {v.status === "GIVEN" ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Icon name="check" size={16} color={t.green} strokeWidth={2.4} />
          <Text style={{ fontFamily: font.cBold, fontSize: 13, letterSpacing: 1.2, color: t.green }}>GIVEN</Text>
        </View>
      ) : canEdit ? (
        <Pressable
          onPress={onMark}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={`Mark ${v.vaccineName} as given`}
          hitSlop={6}
          style={({ pressed }) => ({ height: 36, paddingHorizontal: space(3), borderRadius: 18, borderWidth: 1.5, borderColor: t.blue, justifyContent: "center", opacity: pressed || busy ? 0.5 : 1 })}
        >
          <T v="strong" color={t.blue} style={{ fontSize: 14 }}>Mark given</T>
        </Pressable>
      ) : v.overdue ? (
        <PenRing>
          <Text style={{ fontFamily: font.cBold, fontSize: 13, letterSpacing: 1.2, color: t.red }}>OVERDUE</Text>
        </PenRing>
      ) : null}
    </View>
  );
}
