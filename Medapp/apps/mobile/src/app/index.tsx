import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useSession } from "../stores/session";

export default function Index() {
  const { hydrated, user, memberMode } = useSession();
  if (!hydrated)
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator />
      </View>
    );
  if (!user) return <Redirect href="/login" />;
  return <Redirect href={memberMode ? "/today" : "/dashboard"} />;
}
