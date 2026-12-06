import { View, Text, Pressable } from "react-native";
import { router } from "expo-router";
import type { AppointmentDto } from "@familyhealth/shared";
import { useAppointments } from "../api/hooks";
import { useTheme } from "../theme/useTheme";
import { space, tiles } from "../theme/tokens";
import { clock, dayParts, MONTHS_SHORT, relativeDay, WEEKDAYS_SHORT } from "../lib/dates";
import { useHue } from "./MemberAvatar";
import { T, Row, IconTile, SectionHead, SkeletonRows } from "../ui";

const at = (iso: string) => {
  const c = clock(iso);
  return `${c.time} ${c.meridiem}`;
};

/** "Tomorrow, 10:30 AM" or "Thu 10 Dec, 10:30 AM". */
export function appointmentWhen(a: AppointmentDto) {
  return `${relativeDay(a.date)}, ${at(a.startsAt)}`;
}

export function openAppointment(a: AppointmentDto) {
  router.push({ pathname: "/appointment", params: { memberId: a.memberId, appointmentId: a.id } });
}

/**
 * An appointment written on the calendar: the date (or, in a day's list, the time) in
 * the left column, who with and what for on the right, and where.
 */
export function AppointmentRow({ a, who, lead = "date", onPress }: { a: AppointmentDto; who?: boolean; lead?: "date" | "time"; onPress?: () => void }) {
  const { t, font } = useTheme();
  const hue = useHue(a.memberId);
  const { d, m, dow } = dayParts(a.date);
  const c = clock(a.startsAt);
  const what = [a.purpose, lead === "date" ? at(a.startsAt) : null].filter(Boolean).join(", ");
  const label = `${who ? `${a.memberName}: ` : ""}${a.doctor}, ${appointmentWhen(a)}${a.purpose ? `, ${a.purpose}` : ""}${a.place ? `, at ${a.place}` : ""}`;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={label}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", minHeight: 76, borderBottomWidth: 1, borderColor: t.rule, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ width: 64, alignSelf: "stretch", justifyContent: "center", borderRightWidth: 1, borderColor: t.rule }}>
        {lead === "date" ? (
          <>
            <Text style={{ fontFamily: font.cBold, fontSize: 30, lineHeight: 32, color: dow === 0 ? t.red : t.ink, fontVariant: ["tabular-nums"] }}>{d}</Text>
            <Text style={{ fontFamily: font.cSemibold, fontSize: 11, letterSpacing: 1.3, color: t.red, textTransform: "uppercase" }}>{`${WEEKDAYS_SHORT[dow]} ${MONTHS_SHORT[m]}`}</Text>
          </>
        ) : (
          <Text style={{ fontFamily: font.cBold, fontSize: 21, color: t.ink, fontVariant: ["tabular-nums"] }}>
            {c.time}
            <Text style={{ fontFamily: font.cSemibold, fontSize: 12, color: t.inkMuted }}>{` ${c.meridiem}`}</Text>
          </Text>
        )}
      </View>
      <View style={{ flex: 1, paddingHorizontal: space(3), paddingVertical: space(3) }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space(1.5) }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.blue }} />
          <T v="entry" numberOfLines={1} style={{ flexShrink: 1 }}>{a.doctor}</T>
        </View>
        <T v="small" muted numberOfLines={2} style={{ marginTop: 2 }}>
          {who ? <Text style={{ color: hue.ink, fontFamily: font.semibold }}>{a.memberName}</Text> : null}
          {who && what ? ", " : null}
          {what}
        </T>
        {a.place ? <T v="small" muted numberOfLines={1}>{a.place}</T> : null}
      </View>
    </Pressable>
  );
}

/**
 * The person's page: what's coming up, and the last visit with its notes (what the
 * doctor said), so the next one starts from there.
 */
export function AppointmentsSection({ memberId, first, canEdit }: { memberId: string; first: string; canEdit: boolean }) {
  const { t } = useTheme();
  const q = useAppointments(memberId);
  const now = Date.now();
  const all = q.data ?? [];
  // An appointment stays "coming up" until two hours after it starts.
  const upcoming = all.filter((a) => new Date(a.startsAt).getTime() > now - 2 * 3600 * 1000);
  const last = [...all].reverse().find((a) => new Date(a.startsAt).getTime() <= now - 2 * 3600 * 1000);
  const open = canEdit ? openAppointment : undefined;

  return (
    <View>
      <SectionHead title="Appointments" meta={upcoming.length ? `${upcoming.length} coming up` : undefined} />
      {q.isPending ? (
        <SkeletonRows rows={1} />
      ) : (
        <>
          {upcoming.map((a) => (
            <AppointmentRow key={a.id} a={a} onPress={open ? () => open(a) : undefined} />
          ))}
          {last ? (
            <View>
              <T v="caption" muted style={{ marginTop: space(4) }}>Last visit</T>
              <AppointmentRow a={last} onPress={open ? () => open(last) : undefined} />
              {last.notes ? (
                <View style={{ paddingVertical: space(3), paddingLeft: space(3), borderLeftWidth: 2, borderColor: t.blue, marginTop: space(2) }}>
                  <T v="small" muted>Notes</T>
                  <T style={{ marginTop: 2 }}>{last.notes}</T>
                </View>
              ) : null}
            </View>
          ) : null}
          {upcoming.length === 0 && !last ? (
            <T muted style={{ paddingVertical: space(3) }}>{`Nothing booked. Add ${first}'s next doctor's visit and the family gets a reminder the day before.`}</T>
          ) : null}
        </>
      )}
      {canEdit ? (
        <Row
          onPress={() => router.push({ pathname: "/appointment", params: { memberId } })}
          leading={<IconTile icon="today" color={tiles.blue} />}
          title={<T v="strong" color={t.blue}>Add an appointment</T>}
          chevron={false}
        />
      ) : null}
    </View>
  );
}
