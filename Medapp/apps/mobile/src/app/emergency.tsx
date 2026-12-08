import { View, Text, Pressable, Linking } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMedications, useMember } from "../api/hooks";
import { useSession } from "../stores/session";
import { useTheme } from "../theme/useTheme";
import { space, radius } from "../theme/tokens";
import { emergencyFacts, emergencyText, missingEmergencyInfo, NOT_RECORDED } from "../lib/emergency";
import { canChange } from "../lib/roles";
import { shareText } from "../lib/share";
import { Icon } from "../components/Icon";
import { QrCode } from "../components/QrCode";
import { Screen, TopBar, T, Button, Notice, SkeletonRows, EmptyState } from "../ui";

/** A label over its value, the way a printed card lays out its fields. */
function Fact({ label, value, alarm }: { label: string; value: string; alarm?: boolean }) {
  const { t } = useTheme();
  const unknown = value === NOT_RECORDED;
  return (
    <View style={{ paddingVertical: space(3), borderBottomWidth: 1, borderColor: t.rule }}>
      <T v="caption" muted>{label}</T>
      <T v={alarm ? "strong" : "body"} color={alarm ? t.red : unknown ? t.inkMuted : t.ink} style={{ marginTop: 2 }}>{value}</T>
    </View>
  );
}

// The card a parent can show a paramedic, or a new doctor: what to know first and who
// to call. The QR code holds the same text, readable by any phone camera offline.
export default function EmergencyCard() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const { t, font } = useTheme();
  const memberMode = useSession((s) => s.memberMode);
  const { member, family, isPending } = useMember(memberId);
  const meds = useMedications(memberId);

  if (isPending || meds.isPending) return <Screen><TopBar /><SkeletonRows rows={6} /></Screen>;
  if (!member) return <Screen><TopBar /><EmptyState title="Not found" text="This person is no longer in your family, or you do not have access." /></Screen>;

  const f = emergencyFacts(member, member.medical, meds.data ?? []);
  const text = emergencyText(member, member.medical, meds.data ?? []);
  const missing = missingEmergencyInfo(member.medical);
  const canEdit = !memberMode && canChange(family?.role);
  const noAllergy = /^(none|no known|nil|nkda)/i.test(f.allergies);
  const edit = () => router.push({ pathname: "/medical", params: { memberId } });

  return (
    <Screen>
      <TopBar title="Emergency card" />

      {canEdit && missing.length ? (
        <Notice
          tone="attention"
          title="Make the card complete"
          text={`Add ${missing.join(", ").replace(/, ([^,]*)$/, " and $1")}. A paramedic asks for these first.`}
          action={<Button label="Add details" variant="secondary" full={false} onPress={edit} />}
        />
      ) : null}

      <View style={{ marginTop: space(4), borderRadius: radius.card, borderWidth: 1, borderColor: t.rule, overflow: "hidden", backgroundColor: t.paper }}>
        <View style={{ backgroundColor: t.red, paddingHorizontal: space(5), paddingVertical: space(3) }}>
          <Text style={{ color: t.onRed, fontFamily: font.cBold, fontSize: 18, letterSpacing: 3, textTransform: "uppercase" }}>In an emergency</Text>
        </View>
        <View style={{ paddingHorizontal: space(5), paddingBottom: space(5) }}>
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space(4), paddingTop: space(4), paddingBottom: space(3), borderBottomWidth: 1, borderColor: t.ink }}>
            <View style={{ flex: 1 }}>
              <T v="title">{member.name}</T>
              <T v="small" muted style={{ marginTop: 2 }}>{`${f.who.split(", ").slice(1).join(", ")}, born ${f.born}`}</T>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <T v="caption" muted>Blood group</T>
              <Text style={{ fontFamily: font.cBold, fontSize: 44, lineHeight: 46, color: f.bloodGroup === NOT_RECORDED ? t.inkMuted : t.red }}>
                {f.bloodGroup === NOT_RECORDED ? "?" : f.bloodGroup}
              </Text>
            </View>
          </View>

          <Fact label="Allergies" value={f.allergies} alarm={f.allergies !== NOT_RECORDED && !noAllergy} />
          <Fact label="Long-term conditions" value={f.conditions} />
          <View style={{ paddingVertical: space(3), borderBottomWidth: 1, borderColor: t.rule }}>
            <T v="caption" muted>Medicines</T>
            {f.medicines.length ? (
              f.medicines.map((m) => <T key={m} style={{ marginTop: 2 }}>{m}</T>)
            ) : (
              <T muted style={{ marginTop: 2 }}>None</T>
            )}
          </View>

          <T v="caption" muted style={{ marginTop: space(3) }}>Call</T>
          {member.medical?.contacts.length ? (
            member.medical.contacts.map((c) => (
              <Pressable
                key={c.phone}
                onPress={() => Linking.openURL(`tel:${c.phone.replace(/[^+\d]/g, "")}`)}
                accessibilityRole="button"
                accessibilityLabel={`Call ${c.name}${c.relation ? `, ${c.relation}` : ""}, ${c.phone}`}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space(3), minHeight: 56, borderBottomWidth: 1, borderColor: t.rule, opacity: pressed ? 0.6 : 1 })}
              >
                <View style={{ flex: 1 }}>
                  <T v="strong">{`${c.name}${c.relation ? `, ${c.relation.toLowerCase()}` : ""}`}</T>
                  <T v="num" muted>{c.phone}</T>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: space(3), minHeight: 40, borderRadius: radius.pill, backgroundColor: t.greenTint }}>
                  <Icon name="phone" size={16} color={t.green} strokeWidth={2.2} />
                  <Text style={{ fontFamily: font.cBold, fontSize: 15, letterSpacing: 1, color: t.green, textTransform: "uppercase" }}>Call</Text>
                </View>
              </Pressable>
            ))
          ) : (
            <T muted style={{ marginTop: 2 }}>{NOT_RECORDED}</T>
          )}

          <View style={{ alignItems: "center", marginTop: space(5) }}>
            <QrCode value={text} size={240} label={`QR code holding this card's text`} />
            <T v="small" muted center style={{ marginTop: space(2), maxWidth: 280 }}>
              Any phone camera reads this code, with no app and no internet.
            </T>
          </View>
        </View>
      </View>

      <Button label="Share the card" icon="share" variant="secondary" onPress={() => shareText(text).catch(() => {})} />
      {canEdit ? <Button label="Change these details" icon="edit" variant="quiet" onPress={edit} /> : null}
      <T v="small" muted style={{ marginTop: space(4) }}>
        Tip: take a screenshot and set it as the phone's lock screen, so anyone helping can see it without unlocking the phone.
      </T>
    </Screen>
  );
}
