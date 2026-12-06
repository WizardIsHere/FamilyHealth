import { useState } from "react";
import { router } from "expo-router";
import { api, ApiError } from "../api/client";
import { AuthHeader } from "../components/AuthHeader";
import { Screen, TopBar, Field, Button, InlineError, Notice } from "../ui";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Enter the email address you signed up with.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await api.post("/auth/forgot", { email: email.trim().toLowerCase() });
      setSent(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not reach the server. Check your connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <TopBar onBack={() => (router.canGoBack() ? router.back() : router.replace("/login"))} />
      <AuthHeader title="Reset your password" text="We will email you a link to choose a new one." />
      {sent ? (
        <>
          <Notice title="Check your email" text={`If ${email.trim()} has an account, a reset link is on its way. It works for 30 minutes.`} />
          <Button label="Back to sign in" onPress={() => router.replace("/login")} />
        </>
      ) : (
        <>
          <Field label="Email" value={email} onChangeText={(v) => { setEmail(v); setError(""); }} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="you@example.com" returnKeyType="send" onSubmitEditing={submit} />
          <InlineError text={error} />
          <Button label="Send reset link" onPress={submit} loading={loading} />
        </>
      )}
    </Screen>
  );
}
