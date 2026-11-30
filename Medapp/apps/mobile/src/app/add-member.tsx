import { useState } from "react";
import { View, Pressable, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../api/client";
import { useTheme } from "../theme/useTheme";
import { radius, space, minTouch } from "../theme/tokens";
import { Screen, Title, Field, Button, ErrorText, Body, Card, Checkbox } from "../ui";

const SEXES = ["MALE", "FEMALE", "OTHER"] as const;

export default function AddMember() {
  const { familyId } = useLocalSearchParams<{ familyId: string }>();
  const { t } = useTheme();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [dob, setDob] = useState("");
  const [sex, setSex] = useState<(typeof SEXES)[number]>("FEMALE");
  const [relation, setRelation] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError("");
    if (!consent) {
      setError("Please confirm consent to continue");
      return;
    }
    setLoading(true);
    try {
      await api.post(`/families/${familyId}/members`, { name, dob, sex, relation, consent });
      qc.invalidateQueries({ queryKey: ["families"] });
      router.back();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not reach the server");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Title>Add a family member</Title>
      <Field label="Name" value={name} onChangeText={setName} />
      <Field label="Date of birth (YYYY-MM-DD)" value={dob} onChangeText={setDob} placeholder="1958-04-12" />
      <Body muted>Sex</Body>
      <View style={{ flexDirection: "row", gap: space(2), marginVertical: space(2) }}>
        {SEXES.map((s) => (
          <Pressable
            key={s}
            onPress={() => setSex(s)}
            accessibilityRole="radio"
            accessibilityState={{ selected: sex === s }}
            accessibilityLabel={s.charAt(0) + s.slice(1).toLowerCase()}
            hitSlop={4}
            style={{
              paddingHorizontal: space(4),
              minHeight: minTouch,
              justifyContent: "center",
              borderRadius: radius.pill,
              borderWidth: 1,
              borderColor: sex === s ? t.accent : t.border,
              backgroundColor: sex === s ? t.accent : "transparent",
            }}
          >
            <Text style={{ color: sex === s ? t.accentText : t.text }}>
              {s.charAt(0) + s.slice(1).toLowerCase()}
            </Text>
          </Pressable>
        ))}
      </View>
      <Field label="Relation to you" value={relation} onChangeText={setRelation} placeholder="Mother, Son..." />

      <Card>
        <Body>
          Their health records (medications, lab reports, vaccinations) will be stored securely and
          visible to this family's caregivers. You can export or delete this data at any time.
        </Body>
        <View style={{ marginTop: space(3) }}>
          <Checkbox
            checked={consent}
            onToggle={() => setConsent(!consent)}
            label="I have this person's consent (or I am their legal guardian)"
          />
        </View>
      </Card>

      <ErrorText>{error}</ErrorText>
      <Button label="Add member" icon="person-add" onPress={submit} loading={loading} />
      <Button label="Cancel" variant="secondary" onPress={() => router.back()} />
    </Screen>
  );
}
