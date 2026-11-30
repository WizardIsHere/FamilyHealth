import { useState } from "react";
import { router, Link } from "expo-router";
import { Text, View } from "react-native";
import { api, ApiError } from "../api/client";
import { useSession } from "../stores/session";
import { useTheme } from "../theme/useTheme";
import { space } from "../theme/tokens";
import { FamilyEmblem } from "../components/illustrations";
import { Screen, Title, Field, Button, ErrorText, Body } from "../ui";

export default function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const signIn = useSession((s) => s.signIn);
  const { t, font } = useTheme();

  const submit = async () => {
    setError("");
    setLoading(true);
    try {
      const tokens = await api.post<Parameters<typeof signIn>[0]>("/auth/register", {
        name,
        email,
        password,
      });
      await signIn(tokens);
      router.replace("/dashboard");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not reach the server");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <View style={{ alignItems: "center", marginBottom: space(5) }}>
        <FamilyEmblem />
      </View>
      <Title>Create your account</Title>
      <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" />
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
      />
      <Field
        label="Password (8+ characters)"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      <ErrorText>{error}</ErrorText>
      <Button label="Create account" onPress={submit} loading={loading} />
      <Link href="/login" style={{ marginTop: 24 }}>
        <Body muted>
          Already have an account? <Text style={{ color: t.accent, fontFamily: font.semibold }}>Log in</Text>
        </Body>
      </Link>
    </Screen>
  );
}
