import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import type { AuthTokens } from "@familyhealth/shared";
import { api, ApiError } from "../api/client";
import { useSession } from "../stores/session";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { AuthHeader } from "../components/AuthHeader";
import { Screen, Field, Button, InlineError, T } from "../ui";

export default function Login() {
  const { t } = useTheme();
  const signIn = useSession((s) => s.signIn);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const tokens = await api.post<AuthTokens>("/auth/login", { email: email.trim().toLowerCase(), password });
      await signIn(tokens);
      router.replace("/today");
    } catch (e) {
      setError(e instanceof ApiError ? (e.status === 401 ? "That email and password do not match." : e.message) : "Could not reach the server. Check your connection.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <AuthHeader title="Sign in" text="Everyone's medicines, reports and vaccines on one calendar." />
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" placeholder="you@example.com" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={submit} />
      <InlineError text={error} />
      <View style={{ marginTop: space(4) }}>
        <Button label="Sign in" onPress={submit} loading={loading} />
      </View>
      <Button label="Forgot password?" variant="quiet" onPress={() => router.push("/forgot-password")} />

      <View style={{ marginTop: space(8), paddingTop: space(4), borderTopWidth: 1, borderColor: t.rule }}>
        <T muted center>New to FamilyHealth?</T>
        <Button label="Create an account" variant="secondary" onPress={() => router.push("/register")} />
      </View>
    </Screen>
  );
}
