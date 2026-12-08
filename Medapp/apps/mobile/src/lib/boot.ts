import { Platform } from "react-native";
import * as SplashScreen from "expo-splash-screen";

// The first thing anyone sees is never a spinner. On a phone the native splash stays up
// until the app is ready, then fades; on the web the loading screen in public/index.html
// does the same. Imported once, at the top of the root layout, so this runs first.
if (Platform.OS !== "web") {
  SplashScreen.preventAutoHideAsync().catch(() => {});
  SplashScreen.setOptions({ duration: 300, fade: true });
}

let done = false;

/** Fonts and the saved sign-in are ready: let the app show. Safe to call more than once. */
export function bootDone() {
  if (done) return;
  done = true;
  if (Platform.OS === "web") (globalThis as { __bootDone?: () => void }).__bootDone?.();
  else SplashScreen.hideAsync().catch(() => {});
}
