import { useState } from "react";
import { router } from "expo-router";
import { api, ApiError } from "../api/client";
import { Screen, Title, Field, Button, ErrorText, Body } from "../ui";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError("");
    setLoading(true);
    try {
      await api.post("/auth/forgot", { email });
      setSent(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not reach the server");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <Title>Reset password</Title>
      {sent ? (
        <>
          <Body>If an account exists for that email, we've sent a reset link. It expires in 30 minutes.</Body>
          <Button label="Back to log in" onPress={() => router.replace("/login")} />
        </>
      ) : (
        <>
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <ErrorText>{error}</ErrorText>
          <Button label="Send reset link" onPress={submit} loading={loading} />
        </>
      )}
    </Screen>
  );
}
