import { useState } from "react";
import { View, Text } from "react-native";
import { router } from "expo-router";
import type { ReadingDto, ReadingFlag, ReadingKind } from "@familyhealth/shared";
import { useDeleteReading, useMember, useReadings } from "../api/hooks";
import { canChange } from "../lib/roles";
import { useTheme } from "../theme/useTheme";
import { space, radius, tiles } from "../theme/tokens";
import { clock, relativeDay, shortDate, toDay } from "../lib/dates";
import { CONTEXT_WORD, FLAG_WORD, KIND_NAME, readingValue } from "../lib/readings";
import { Icon, type IconName } from "./Icon";
import { T, Row, ArtDisc, IconTile, Sheet, Button, InlineError } from "../ui";

export const KIND_ART = { BP: "red_heart", SUGAR: "drop_of_blood" } as const;

const at = (iso: string) => {
  const c = clock(iso);
  return `${c.time} ${c.meridiem}`;
};
/** "7:45 AM today", "9:10 PM yesterday", "7:40 AM, Mon 30 Nov". */
export function readingWhen(iso: string) {
  const day = toDay(new Date(iso));
  const rel = relativeDay(day);
  return rel === "Today" || rel === "Yesterday" ? `${at(iso)} ${rel.toLowerCase()}` : `${at(iso)}, ${shortDate(day)}`;
}

/** Where a reading sits, as a glyph and a word: never colour alone. */
export function FlagWord({ flag, bare }: { flag: ReadingFlag; bare?: boolean }) {
  const { t, font, fontScale } = useTheme();
  const m: Record<ReadingFlag, { icon: IconName; color: string; bg: string }> = {
    NORMAL: { icon: "check", color: t.green, bg: t.greenTint },
    HIGH: { icon: "attention", color: t.ink, bg: t.saffronTint },
    LOW: { icon: "attention", color: t.ink, bg: t.saffronTint },
    VERY_HIGH: { icon: "urgent", color: t.red, bg: t.redTint },
    VERY_LOW: { icon: "urgent", color: t.red, bg: t.redTint },
  };
  const s = m[flag];
  return (
    <View
      accessibilityLabel={FLAG_WORD[flag]}
      style={[{ flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 4 }, bare ? null : { backgroundColor: s.bg, borderRadius: radius.pill, paddingHorizontal: 10, minHeight: 28 * Math.min(fontScale, 1.3) }]}
    >
      <Icon name={s.icon} size={15 * fontScale} color={s.color} strokeWidth={2.4} />
      <Text style={{ color: s.color, fontFamily: font.cBold, fontSize: 14 * fontScale, letterSpacing: 1, textTransform: "uppercase" }}>{FLAG_WORD[flag]}</Text>
    </View>
  );
}

function detailLine(r: ReadingDto) {
  return [
    readingWhen(r.takenAt),
    r.kind === "SUGAR" && r.context ? CONTEXT_WORD[r.context].toLowerCase() : null,
    r.pulse ? `pulse ${r.pulse}` : null,
    r.recordedBy ? `by ${r.recordedBy}` : null,
  ]
    .filter(Boolean)
    .join(", ");
}

/** One reading in the list under the chart: the value as the monitor showed it. */
export function ReadingRow({ reading, onPress }: { reading: ReadingDto; onPress: () => void }) {
  const { t, font } = useTheme();
  return (
    <Row
      onPress={onPress}
      chevron={false}
      accessibilityLabel={`${readingValue(reading)}, ${FLAG_WORD[reading.flag]}, ${detailLine(reading)}${reading.note ? `, note: ${reading.note}` : ""}`}
      title={
        <Text style={{ fontFamily: font.cBold, fontSize: 24, lineHeight: 26, color: t.ink }}>
          {reading.kind === "BP" ? `${reading.systolic}/${reading.diastolic}` : String(reading.sugar)}
          <Text style={{ fontFamily: font.cMedium, fontSize: 14, color: t.inkMuted }}>{reading.kind === "BP" ? "  mmHg" : "  mg/dL"}</Text>
        </Text>
      }
      subtitle={
        <View style={{ marginTop: 2 }}>
          <T v="small" muted>{detailLine(reading)}</T>
          {reading.note ? <T v="small" style={{ marginTop: 2 }}>{`“${reading.note}”`}</T> : null}
        </View>
      }
      trailing={<FlagWord flag={reading.flag} />}
    />
  );
}

/** A reading's details, and deleting one written down by mistake. */
export function ReadingSheet({ reading, memberId, onClose }: { reading: ReadingDto; memberId: string; onClose: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const del = useDeleteReading(memberId);
  return (
    <Sheet visible onClose={onClose} title={KIND_NAME[reading.kind]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space(3), marginTop: space(4) }}>
        <T v="display" style={{ fontSize: 40, lineHeight: 44 }}>{readingValue(reading)}</T>
        <FlagWord flag={reading.flag} />
      </View>
      <T muted style={{ marginTop: space(1) }}>{detailLine(reading)}</T>
      {reading.note ? <T style={{ marginTop: space(2) }}>{`“${reading.note}”`}</T> : null}
      <InlineError text={del.error ? "Could not delete it. Try again." : undefined} />
      {confirm ? (
        <>
          <T v="strong" style={{ marginTop: space(5) }}>Delete this reading?</T>
          <Button label="Delete it" variant="danger" icon="trash" loading={del.isPending} onPress={() => del.mutate(reading.id, { onSuccess: onClose })} />
          <Button label="Keep it" variant="secondary" onPress={() => setConfirm(false)} />
        </>
      ) : (
        <View style={{ marginTop: space(4) }}>
          <Button label="Delete this reading" variant="quiet" icon="trash" onPress={() => setConfirm(true)} />
        </View>
      )}
    </Sheet>
  );
}

/** The person's page: the latest blood pressure and sugar, each opening its chart. */
export function ReadingsSummary({ memberId, first }: { memberId: string; first: string }) {
  const { t } = useTheme();
  const bp = useReadings(memberId, "BP", 30);
  const sugar = useReadings(memberId, "SUGAR", 30);
  const open = (kind: ReadingKind) => router.push({ pathname: "/readings", params: { memberId, kind } });
  const rows = ([["BP", bp.data?.[0]], ["SUGAR", sugar.data?.[0]]] as const).filter(([, r]) => !!r);
  const canAdd = canChange(useMember(memberId).family?.role);

  return (
    <View>
      {rows.map(([kind, r]) => (
        <Row
          key={kind}
          onPress={() => open(kind)}
          leading={<ArtDisc name={KIND_ART[kind]} tint={kind === "BP" ? t.redTint : t.blueTint} size={44} />}
          title={KIND_NAME[kind]}
          subtitle={`${readingValue(r!)}, ${readingWhen(r!.takenAt)}`}
          trailing={<FlagWord flag={r!.flag} />}
          accessibilityLabel={`${KIND_NAME[kind]}: ${readingValue(r!)}, ${FLAG_WORD[r!.flag]}, ${readingWhen(r!.takenAt)}`}
        />
      ))}
      {canAdd ? (
        <Row
          onPress={() => router.push({ pathname: "/add-reading", params: { memberId, kind: rows[0]?.[0] ?? "BP" } })}
          leading={<IconTile icon="plus" color={tiles.red} />}
          title={<T v="strong" color={t.blue}>Add a reading</T>}
          subtitle={rows.length ? undefined : `${first}'s blood pressure or sugar, from a home monitor`}
          chevron={false}
        />
      ) : null}
    </View>
  );
}
