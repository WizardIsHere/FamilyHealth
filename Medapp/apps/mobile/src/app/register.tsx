import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { RegisterInput, type AuthTokens } from "@familyhealth/shared";
import { api, ApiError } from "../api/client";
import { useSession } from "../stores/session";
import { space } from "../theme/tokens";
import { AuthHeader } from "../components/AuthHeader";
import { Screen, Field, Button, InlineError } from "../ui";

type Errors = { name?: string; email?: string; password?: string; form?: string };

const MESSAGES: Record<string, string> = {
  name: "Add your name so your family knows who made changes.",
  email: "Enter an email address like name@example.com.",
  password: "Use at least 8 characters.",
};

export default function Register() {
  const signIn = useSession((s) => s.signIn);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const input = { name: name.trim(), email: email.trim().toLowerCase(), password };
    const parsed = RegisterInput.safeParse(input);
    if (!parsed.success) {
      const e: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Errors;
        e[key] ??= MESSAGES[key as string] ?? issue.message;
      }
      setErrors(e);
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const tokens = await api.post<AuthTokens>("/auth/register", parsed.data);
      await signIn(tokens);
      router.replace("/today");
    } catch (e) {
      setErrors({ form: e instanceof ApiError ? (e.status === 409 ? "An account with this email already exists. Sign in instead." : e.message) : "Could not reach the server. Check your connection." });
    } finally {
      setLoading(false);
    }
  };

  const clear = (k: keyof Errors) => setErrors((x) => ({ ...x, [k]: undefined, form: undefined }));

  return (
    <Screen edges={["top", "bottom"]}>
      <AuthHeader title="Create your account" text="You will set up your family next: parents, children, and anyone who helps." />
      <Field label="Your name" value={name} onChangeText={(v) => { setName(v); clear("name"); }} autoCapitalize="words" autoComplete="name" textContentType="name" error={errors.name} />
      <Field label="Email" value={email} onChangeText={(v) => { setEmail(v); clear("email"); }} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" placeholder="you@example.com" error={errors.email} />
      <Field
        label="Password"
        value={password}
        onChangeText={(v) => { setPassword(v); clear("password"); }}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        hint="At least 8 characters"
        error={errors.password}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <InlineError text={errors.form} />
      <View style={{ marginTop: space(4) }}>
        <Button label="Create account" onPress={submit} loading={loading} />
      </View>
      <Button label="I already have an account" variant="quiet" onPress={() => (router.canGoBack() ? router.back() : router.replace("/login"))} />
    </Screen>
  );
}
