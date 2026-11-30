import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../api/client";
import { Screen, Title, Field, Button, ErrorText } from "../ui";

export default function AddMedication() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [strength, setStrength] = useState("");
  const [time, setTime] = useState("08:00");
  const [pillsRemaining, setPillsRemaining] = useState("");
  const [instructions, setInstructions] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError("");
    setLoading(true);
    try {
      await api.post(`/members/${memberId}/medications`, {
        name,
        strength: strength || undefined,
        timesOfDay: [time],
        daysOfWeek: [],
        quantity: 1,
        instructions: instructions || undefined,
        pillsRemaining: pillsRemaining ? Number(pillsRemaining) : undefined,
      });
      qc.invalidateQueries({ queryKey: ["medications", memberId] });
      router.back();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not reach the server");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Title>Add a medication</Title>
      <Field label="Name" value={name} onChangeText={setName} placeholder="Metformin" />
      <Field label="Strength" value={strength} onChangeText={setStrength} placeholder="500mg" />
      <Field label="Time of day (HH:MM)" value={time} onChangeText={setTime} placeholder="08:00" />
      <Field
        label="Pills remaining (optional)"
        value={pillsRemaining}
        onChangeText={setPillsRemaining}
        placeholder="30"
        keyboardType="number-pad"
      />
      <Field label="Instructions (optional)" value={instructions} onChangeText={setInstructions} placeholder="Take with food" />
      <ErrorText>{error}</ErrorText>
      <Button label="Add medication" icon="add-circle" onPress={submit} loading={loading} />
      <Button label="Cancel" variant="secondary" onPress={() => router.back()} />
    </Screen>
  );
}
