import { useColorScheme } from "react-native";
import { color, memberMode, font, type Theme } from "./tokens";
import { useSession } from "../stores/session";

export function useTheme(): { t: Theme; fontScale: number; font: typeof font } {
  const scheme = useColorScheme() === "dark" ? "dark" : "light";
  const isMember = useSession((s) => s.memberMode);
  if (isMember) return { t: memberMode[scheme], fontScale: memberMode.fontScale, font };
  return { t: color[scheme], fontScale: 1, font };
}
