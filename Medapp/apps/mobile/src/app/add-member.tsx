import { useEffect, useState } from "react";
import { View, Pressable, ScrollView, Text } from "react-native";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { MemberProfileDto, Sex } from "@familyhealth/shared";
import { api, ApiError } from "../api/client";
import { useFamilies, useMember } from "../api/hooks";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { todayDay, longDate, ageLabel } from "../lib/dates";
import { FIGURES, TONES, defaultFigure, personImage, type Figure, type Tone } from "../lib/avatars";
import { CalendarSheet } from "../components/calendar";
import { Icon } from "../components/Icon";
import { Screen, TopBar, T, Field, Chip, ChipRow, PickerField, Segmented, Button, InlineError, SkeletonRows } from "../ui";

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

type Look = Figure | "auto";

/** Add a person to a family, or edit one (memberId param). */
export default function AddMember() {
  const params = useLocalSearchParams<{ familyId?: string; memberId?: string }>();
  const editing = !!params.memberId;
  const { t } = useTheme();
  const qc = useQueryClient();
  const families = useFamilies();
  const { member: existing, isError: loadFailed } = useMember(params.memberId);
  const familyId = params.familyId ?? existing?.familyId ?? families.data?.find((f) => f.role !== "MEMBER")?.id;

  const [name, setName] = useState("");
  const [relation, setRelation] = useState<string | null>(null);
  const [otherRelation, setOtherRelation] = useState("");
  const [sex, setSex] = useState<Sex>("FEMALE");
  const [dob, setDob] = useState<string | null>(null);
  const [figure, setFigure] = useState<Look>("auto");
  const [tone, setTone] = useState<Tone>("default");
  const [dobSheet, setDobSheet] = useState(false);
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [loaded, setLoaded] = useState(!editing);

  useEffect(() => {
    if (!existing || loaded) return;
    setName(existing.name);
    const known = RELATIONS.some((r) => r.label === existing.relation && r.label !== "Other");
    setRelation(known ? existing.relation : "Other");
    if (!known) setOtherRelation(existing.relation);
    setSex(existing.sex);
    setDob(existing.dob.slice(0, 10));
    const [f, tn] = (existing.avatarStyle ?? "").split(":");
    setFigure(FIGURES.some((x) => x.key === f) ? (f as Figure) : "auto");
    setTone(TONES.some((x) => x.key === tn) ? (tn as Tone) : "default");
    setLoaded(true);
  }, [existing, loaded]);

  const relationValue = relation === "Other" ? otherRelation.trim() : relation;
  // Until a birth date is chosen, show an adult of the chosen sex.
  const autoFigure: Figure = dob ? defaultFigure({ sex, dob }) : sex === "FEMALE" ? "woman" : sex === "MALE" ? "man" : "person";
  const avatarStyle = figure === "auto" && tone === "default" ? null : `${figure}:${tone}`;

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["families"] });
    qc.invalidateQueries({ queryKey: ["overview"] });
    qc.invalidateQueries({ queryKey: ["vaccinations"] });
  };

  const save = useMutation({
    mutationFn: () =>
      editing
        ? api.patch<MemberProfileDto>(`/members/${params.memberId}`, { name: name.trim(), dob, sex, relation: relationValue, avatarStyle })
        : api.post<MemberProfileDto>(`/families/${familyId}/members`, {
            name: name.trim(),
            dob,
            sex,
            relation: relationValue,
            consent,
            avatarStyle: avatarStyle ?? undefined,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          }),
    onSuccess: (m) => {
      invalidate();
      if (editing) router.back();
      else router.replace({ pathname: "/member/[memberId]", params: { memberId: m.id } });
    },
  });

  const submit = () => {
    const e: typeof errors = {};
    if (!name.trim()) e.name = "Add their name.";
    if (!relationValue) e.relation = "Choose how they are related to you.";
    if (!dob) e.dob = "Choose their date of birth.";
    if (!editing && !consent) e.consent = "Confirm you have their consent.";
    setErrors(e);
    if (!Object.values(e).some(Boolean)) save.mutate();
  };

  const first = existing?.name.split(" ")[0];

  if (editing && !loaded)
    return (
      <Screen>
        <TopBar title="Edit details" onBack={() => router.back()} />
        {loadFailed ? <InlineError text="Could not load this person." /> : <SkeletonRows rows={4} />}
      </Screen>
    );

  return (
    <Screen footer={<Button label={editing ? "Save changes" : "Add to family"} icon="check" onPress={submit} loading={save.isPending} />}>
      <TopBar title={editing ? `Edit ${first ?? "details"}` : "Add a family member"} onBack={() => router.back()} />

      <LookPicker figure={figure} tone={tone} autoFigure={autoFigure} onFigure={setFigure} onTone={setTone} />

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
      {editing ? <T v="small" muted style={{ marginTop: space(2) }}>Changing it moves any vaccines not yet given to their new dates.</T> : null}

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

      {editing ? null : (
        <>
          <Pressable
            onPress={() => {
              setConsent(!consent);
              setErrors((x) => ({ ...x, consent: undefined }));
            }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: consent }}
            style={{ flexDirection: "row", gap: space(3), marginTop: space(8), paddingTop: space(4), borderTopWidth: 1, borderColor: t.rule }}
          >
            <View style={{ width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: errors.consent ? t.red : consent ? t.blue : t.ink, backgroundColor: consent ? t.blue : "transparent", alignItems: "center", justifyContent: "center" }}>
              {consent ? <Icon name="check" size={18} color={t.onBlue} strokeWidth={2.6} /> : null}
            </View>
            <View style={{ flex: 1 }}>
              <T v="strong">I have their consent, or I am their guardian</T>
              <T v="small" muted style={{ marginTop: 2 }}>
                Their medicines, reports and vaccines are stored securely and visible to this family's caregivers. You can export or delete them at any time.
              </T>
            </View>
          </Pressable>
          <InlineError text={errors.consent} />
        </>
      )}
      <InlineError text={save.error ? (save.error instanceof ApiError ? save.error.message : "Could not reach the server. Try again.") : undefined} />
      {!editing && !familyId && !families.isPending ? <InlineError text="Create a family on the Family tab first." /> : null}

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

/** Big preview, a row of figures (Automatic follows their age), and six skin tones. */
function LookPicker({
  figure,
  tone,
  autoFigure,
  onFigure,
  onTone,
}: {
  figure: Look;
  tone: Tone;
  autoFigure: Figure;
  onFigure: (f: Look) => void;
  onTone: (t: Tone) => void;
}) {
  const { t, font } = useTheme();
  const shown = figure === "auto" ? autoFigure : figure;
  const options: { key: Look; label: string; img: Figure }[] = [
    { key: "auto", label: "Automatic", img: autoFigure },
    ...FIGURES.filter((f) => f.key !== autoFigure).map((f) => ({ key: f.key as Look, label: f.label, img: f.key as Figure })),
  ];
  return (
    <View style={{ marginTop: space(2) }}>
      <View style={{ alignItems: "center", paddingVertical: space(3), borderRadius: 24, backgroundColor: t.blueTint }}>
        <View style={{ width: 112, height: 112, borderRadius: 56, backgroundColor: t.paper, alignItems: "center", justifyContent: "center" }}>
          <Image source={personImage(shown, tone)} style={{ width: 92, height: 92, marginTop: 6 }} contentFit="contain" transition={120} alt="" />
        </View>
        <View style={{ flexDirection: "row", gap: space(2.5), marginTop: space(3) }} accessibilityRole="radiogroup" accessibilityLabel="Skin tone">
          {TONES.map((x) => {
            const on = x.key === tone;
            return (
              <Pressable
                key={x.key}
                onPress={() => onTone(x.key)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${x.label} skin tone`}
                hitSlop={4}
                style={{ width: 40, height: 40, borderRadius: 20, borderWidth: on ? 3 : 2, borderColor: on ? t.blue : t.paper, backgroundColor: x.swatch, alignItems: "center", justifyContent: "center" }}
              >
                {on ? <Icon name="check" size={18} color={x.key === "medium-dark" || x.key === "dark" ? "#FFFFFF" : "#161616"} strokeWidth={2.6} /> : null}
              </Pressable>
            );
          })}
        </View>
      </View>
      <T v="caption" muted style={{ marginTop: space(4) }}>Picture</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2), paddingVertical: space(2) }} style={{ marginHorizontal: -space(1) }}>
        {options.map((o) => {
          const on = o.key === figure;
          return (
            <Pressable
              key={o.key}
              onPress={() => onFigure(o.key)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={o.key === "auto" ? "Automatic picture, follows their age" : o.label}
              style={({ pressed }) => ({ width: 76, alignItems: "center", gap: 4, opacity: pressed ? 0.7 : 1 })}
            >
              <View style={{ width: 64, height: 64, borderRadius: 32, borderWidth: on ? 3 : 1.5, borderColor: on ? t.blue : t.rule, backgroundColor: on ? t.blueTint : t.paperSunk, alignItems: "center", justifyContent: "center" }}>
                <Image source={personImage(o.img, tone)} style={{ width: 48, height: 48, marginTop: 4 }} contentFit="contain" transition={0} alt="" />
              </View>
              <Text numberOfLines={1} style={{ fontFamily: on ? font.bold : font.medium, fontSize: 12, color: on ? t.blue : t.inkMuted }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
