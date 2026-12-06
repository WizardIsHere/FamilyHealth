import { Platform, Share } from "react-native";

/**
 * Shares text through the phone's share sheet, where WhatsApp is one tap away. On the
 * web it uses the browser's share sheet when there is one, and opens WhatsApp otherwise.
 */
export async function shareText(text: string) {
  if (Platform.OS !== "web") {
    await Share.share({ message: text });
    return;
  }
  const nav = globalThis.navigator as (Navigator & { share?: (d: { text: string }) => Promise<void> }) | undefined;
  if (nav?.share) {
    try {
      await nav.share({ text });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // closed the share sheet
    }
  }
  globalThis.open?.(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
}
