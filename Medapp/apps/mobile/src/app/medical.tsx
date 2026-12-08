import { useEffect, useState } from "react";
import { View, Pressable } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { BloodGroup, UpdateMedicalInput, type EmergencyContact } from "@familyhealth/shared";
import { ApiError } from "../api/client";
import { useMember, useUpdateMedical } from "../api/hooks";
import { useTheme } from "../theme/useTheme";
import { space, minTouch } from "../theme/tokens";
import { Icon } from "../components/Icon";
import { Screen, TopBar, T, Field, Chip, ChipRow, Button, InlineError, SkeletonRows } from "../ui";

type Contact = { name: string; relation: string; phone: string };
const blank: Contact = { name: "", relation: "", phone: "" };

// Blood group, allergies, conditions and who to call: the emergency card's details.
export default function MedicalForm() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const { t } = useTheme();
  const { member, isPending } = useMember(memberId);
  const save = useUpdateMedical(memberId);
  const first = member?.name.split(" ")[0] ?? "";

  const [bloodGroup, setBloodGroup] = useState<BloodGroup | null>(null);
  const [allergies, setAllergies] = useState("");
  const [conditions, setConditions] = useState("");
  const [contacts, setContacts] = useState<Contact[]>([{ ...blank }]);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (member && !loaded) {
      const m = member.medical;
      setBloodGroup(m?.bloodGroup ?? null);
      setAllergies(m?.allergies ?? "");
      setConditions(m?.conditions ?? "");
      setContacts(m?.contacts.length ? m.contacts.map((c) => ({ name: c.name, relation: c.relation ?? "", phone: c.phone })) : [{ ...blank }]);
      setLoaded(true);
    }
  }, [member, loaded]);

  const setContact = (i: number, patch: Partial<Contact>) => setContacts((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  const submit = () => {
    setError(null);
    const filled = contacts.filter((c) => c.name.trim() || c.phone.trim());
    const input = {
      bloodGroup,
      allergies: allergies.trim() || null,
      conditions: conditions.trim() || null,
      contacts: filled.map((c): EmergencyContact => ({ name: c.name.trim(), relation: c.relation.trim() || undefined, phone: c.phone.trim() })),
    };
    const check = UpdateMedicalInput.safeParse(input);
    if (!check.success) return setError(check.error.issues[0].message);
    save.mutate(input, { onSuccess: () => (router.canGoBack() ? router.back() : router.replace({ pathname: "/emergency", params: { memberId } })) });
  };

  if (isPending || !loaded)
    return (
      <Screen>
        <TopBar title="Emergency details" onBack={() => router.back()} />
        <SkeletonRows rows={5} />
      </Screen>
    );

  return (
    <Screen footer={<Button label="Save" icon="check" onPress={submit} loading={save.isPending} />}>
      <TopBar title={`${first}'s emergency details`} onBack={() => router.back()} />

      <T v="caption" muted style={{ marginTop: space(4) }}>Blood group</T>
      <ChipRow>
        {BloodGroup.options.map((g) => (
          <Chip key={g} label={g} selected={bloodGroup === g} onPress={() => setBloodGroup(bloodGroup === g ? null : g)} />
        ))}
      </ChipRow>
      <T v="small" muted style={{ marginTop: space(1) }}>Leave it blank if you're not sure: a wrong one is worse than none.</T>

      <Field
        label="Allergies"
        value={allergies}
        onChangeText={setAllergies}
        placeholder="Medicines, foods, anything that caused a reaction"
        maxLength={300}
        multiline
      />
      <ChipRow>
        <Chip label="None known" selected={allergies === "None known"} onPress={() => setAllergies(allergies === "None known" ? "" : "None known")} />
      </ChipRow>
      <Field label="Long-term conditions" value={conditions} onChangeText={setConditions} placeholder="Type 2 diabetes, high blood pressure" maxLength={300} multiline />

      <T v="caption" muted style={{ marginTop: space(8) }}>Who to call</T>
      {contacts.map((c, i) => (
        <View key={i} style={{ marginTop: space(2), paddingBottom: space(4), borderBottomWidth: 1, borderColor: t.ink }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <T v="strong" style={{ flex: 1, marginTop: space(3) }}>{`Contact ${i + 1}`}</T>
            {contacts.length > 1 || c.name || c.phone ? (
              <Pressable
                onPress={() => setContacts((cs) => (cs.length > 1 ? cs.filter((_, j) => j !== i) : [{ ...blank }]))}
                accessibilityRole="button"
                accessibilityLabel={`Remove contact ${i + 1}`}
                style={{ width: minTouch, height: minTouch, alignItems: "center", justifyContent: "center" }}
              >
                <Icon name="close" size={20} color={t.inkMuted} />
              </Pressable>
            ) : null}
          </View>
          <Field label="Name" value={c.name} onChangeText={(v) => setContact(i, { name: v })} placeholder="Priya" autoCapitalize="words" maxLength={60} />
          <Field label="Relation (optional)" value={c.relation} onChangeText={(v) => setContact(i, { relation: v })} placeholder="Daughter" autoCapitalize="words" maxLength={40} />
          <Field label="Phone" value={c.phone} onChangeText={(v) => setContact(i, { phone: v })} placeholder="+91 98765 43210" keyboardType="phone-pad" inputMode="tel" maxLength={20} />
        </View>
      ))}
      {contacts.length < 3 ? <Button label="Add another contact" icon="plus" variant="quiet" full={false} onPress={() => setContacts((cs) => [...cs, { ...blank }])} /> : null}

      <InlineError text={error ?? (save.error ? (save.error instanceof ApiError ? save.error.message : "Could not save. Check your connection and try again.") : undefined)} />
    </Screen>
  );
}
