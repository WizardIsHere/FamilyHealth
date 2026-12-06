import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { api, ApiError } from "../api/client";
import { AuthHeader } from "../components/AuthHeader";
import { Screen, Field, Button, InlineError, Notice } from "../ui";

export default function ResetPassword() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await api.post("/auth/reset", { token, password });
      setDone(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not reach the server. Check your connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <AuthHeader title="Choose a new password" />
      {!token ? (
        <>
          <Notice tone="attention" text="This reset link is incomplete. Ask for a new one from the sign in screen." />
          <Button label="Back to sign in" variant="secondary" onPress={() => router.replace("/login")} />
        </>
      ) : done ? (
        <>
          <Notice title="Password updated" text="Sign in with your new password." />
          <Button label="Sign in" onPress={() => router.replace("/login")} />
        </>
      ) : (
        <>
          <Field label="New password" value={password} onChangeText={(v) => { setPassword(v); setError(""); }} secureTextEntry autoComplete="new-password" hint="At least 8 characters" returnKeyType="go" onSubmitEditing={submit} />
          <InlineError text={error} />
          <Button label="Update password" onPress={submit} loading={loading} />
        </>
      )}
    </Screen>
  );
}
