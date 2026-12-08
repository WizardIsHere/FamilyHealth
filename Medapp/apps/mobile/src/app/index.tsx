import { Redirect } from "expo-router";
import { useSession } from "../stores/session";
import { BootScreen } from "../components/BootScreen";

export default function Index() {
  const { hydrated, user, memberMode, memberModeId } = useSession();
  if (!hydrated) return <BootScreen />;
  if (!user) return <Redirect href="/login" />;
  if (memberMode && memberModeId) return <Redirect href={{ pathname: "/member-mode", params: { memberId: memberModeId } }} />;
  return <Redirect href="/today" />;
}
