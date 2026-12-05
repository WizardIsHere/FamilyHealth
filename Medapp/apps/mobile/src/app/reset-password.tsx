import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { api, ApiError } from "../api/client";
import { Screen, Title, Field, Button, ErrorText, Body } from "../ui";

export default function ResetPassword() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError("");
    setLoading(true);
    try {
      await api.post("/auth/reset", { token, password });
      setDone(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not reach the server");
    } finally {
      setLoading(false);
    }
  };

  if (!token) return <Screen><Body>This reset link is incomplete. Request a new one from the login screen.</Body></Screen>;

  return (
    <Screen>
      <Title>Choose a new password</Title>
      {done ? (
        <>
          <Body>Password updated. Log in with your new password.</Body>
          <Button label="Log in" onPress={() => router.replace("/login")} />
        </>
      ) : (
        <>
          <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
          <ErrorText>{error}</ErrorText>
          <Button label="Update password" onPress={submit} loading={loading} />
        </>
      )}
    </Screen>
  );
}
