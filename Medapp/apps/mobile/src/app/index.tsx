import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useSession } from "../stores/session";
import { useTheme } from "../theme/useTheme";

export default function Index() {
  const { hydrated, user, memberMode, memberModeId } = useSession();
  const { t } = useTheme();
  if (!hydrated)
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: t.paper }}>
        <ActivityIndicator color={t.blue} />
      </View>
    );
  if (!user) return <Redirect href="/login" />;
  if (memberMode && memberModeId) return <Redirect href={{ pathname: "/member-mode", params: { memberId: memberModeId } }} />;
  return <Redirect href="/today" />;
}
