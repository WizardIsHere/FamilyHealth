import { useState } from "react";
import { View, Pressable } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { MemberProfileDto, Sex } from "@familyhealth/shared";
import { api, ApiError } from "../api/client";
import { useFamilies } from "../api/hooks";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { todayDay, longDate, ageLabel } from "../lib/dates";
import { CalendarSheet } from "../components/calendar";
import { Icon } from "../components/Icon";
import { Screen, TopBar, T, Field, Chip, ChipRow, PickerField, Segmented, Button, InlineError } from "../ui";

const RELATIONS: { label: string; sex?: Sex }[] = [
  { label: "Mother", sex: "FEMALE" },
  { label: "Father", sex: "MALE" },
  { label: "Wife", sex: "FEMALE" },
  { label: "Husband", sex: "MALE" },
  { label: "Daughter", sex: "FEMALE" },
  { label: "Son", sex: "MALE" },
  { label: "Grandmother", sex: "FEMALE" },
  { label: "Grandfather", sex: "MALE" },
  { label: "Myself" },
  { label: "Other" },
];

export default function AddMember() {
  const params = useLocalSearchParams<{ familyId?: string }>();
  const { t } = useTheme();
  const qc = useQueryClient();
  const families = useFamilies();
  const familyId = params.familyId ?? families.data?.find((f) => f.role !== "MEMBER")?.id;

  const [name, setName] = useState("");
  const [relation, setRelation] = useState<string | null>(null);
  const [otherRelation, setOtherRelation] = useState("");
  const [sex, setSex] = useState<Sex>("FEMALE");
  const [dob, setDob] = useState<string | null>(null);
  const [dobSheet, setDobSheet] = useState(false);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const relationValue = relation === "Other" ? otherRelation.trim() : relation;

  const create = useMutation({
    mutationFn: () =>
      api.post<MemberProfileDto>(`/families/${familyId}/members`, {
        name: name.trim(),
        dob,
        sex,
        relation: relationValue,
        consent,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    onSuccess: (m) => {
      qc.invalidateQueries({ queryKey: ["families"] });
      qc.invalidateQueries({ queryKey: ["overview"] });
      router.replace({ pathname: "/member/[memberId]", params: { memberId: m.id } });
    },
  });

  const submit = () => {
    const e: typeof errors = {};
    if (!name.trim()) e.name = "Add their name.";
    if (!relationValue) e.relation = "Choose how they are related to you.";
    if (!dob) e.dob = "Choose their date of birth.";
    if (!consent) e.consent = "Confirm you have their consent.";
    setErrors(e);
    if (!Object.values(e).some(Boolean)) create.mutate();
  };

  return (
    <Screen footer={<Button label="Add to family" icon="check" onPress={submit} loading={create.isPending} />}>
      <TopBar title="Add a family member" onBack={() => router.back()} />

      <Field
        label="Name"
        value={name}
        onChangeText={(v) => {
          setName(v);
          setErrors((x) => ({ ...x, name: undefined }));
        }}
        autoCapitalize="words"
        hint="Whatever your family calls them. It is what the calendar shows."
        error={errors.name}
      />

      <T v="caption" muted style={{ marginTop: space(6) }}>They are your</T>
      <ChipRow>
        {RELATIONS.map((r) => (
          <Chip
            key={r.label}
            label={r.label}
            selected={relation === r.label}
            onPress={() => {
              setRelation(r.label);
              if (r.sex) setSex(r.sex);
              setErrors((x) => ({ ...x, relation: undefined }));
            }}
          />
        ))}
      </ChipRow>
      {relation === "Other" ? (
        <Field label="Relation" value={otherRelation} onChangeText={setOtherRelation} placeholder="Aunt, neighbour, cousin" autoCapitalize="words" />
      ) : null}
      <InlineError text={errors.relation} />

      <PickerField
        label="Date of birth"
        value={dob ? `${longDate(dob)}  (${ageLabel(dob)})` : undefined}
        placeholder="Choose a date"
        icon="today"
        onPress={() => setDobSheet(true)}
        error={errors.dob}
      />

      <T v="caption" muted style={{ marginTop: space(6) }}>Sex</T>
      <Segmented
        options={[
          { key: "FEMALE", label: "Female" },
          { key: "MALE", label: "Male" },
          { key: "OTHER", label: "Other" },
        ]}
        value={sex}
        onChange={setSex}
      />
      <T v="small" muted style={{ marginTop: space(2) }}>Used for lab reference ranges and the child vaccine schedule.</T>

      <Pressable
        onPress={() => {
          setConsent(!consent);
          setErrors((x) => ({ ...x, consent: undefined }));
        }}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: consent }}
        style={{ flexDirection: "row", gap: space(3), marginTop: space(8), paddingTop: space(4), borderTopWidth: 1, borderColor: t.ink }}
      >
        <View style={{ width: 28, height: 28, borderRadius: 6, borderWidth: 2, borderColor: errors.consent ? t.red : t.ink, backgroundColor: consent ? t.ink : "transparent", alignItems: "center", justifyContent: "center" }}>
          {consent ? <Icon name="check" size={18} color={t.paper} strokeWidth={2.6} /> : null}
        </View>
        <View style={{ flex: 1 }}>
          <T v="strong">I have their consent, or I am their guardian</T>
          <T v="small" muted style={{ marginTop: 2 }}>
            Their medicines, reports and vaccines are stored securely and visible to this family's caregivers. You can export or delete them at any time.
          </T>
        </View>
      </Pressable>
      <InlineError text={errors.consent} />
      <InlineError text={create.error ? (create.error instanceof ApiError ? create.error.message : "Could not reach the server. Try again.") : undefined} />
      {!familyId && !families.isPending ? <InlineError text="Create a family on the Family tab first." /> : null}

      <CalendarSheet
        visible={dobSheet}
        title="Date of birth"
        value={dob}
        max={todayDay()}
        startInYears
        onClose={() => setDobSheet(false)}
        onChange={(d) => {
          setDob(d);
          setDobSheet(false);
          setErrors((x) => ({ ...x, dob: undefined }));
        }}
      />
    </Screen>
  );
}
